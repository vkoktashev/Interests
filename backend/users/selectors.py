import collections
import random
from datetime import datetime, timedelta
from heapq import nsmallest
from itertools import chain

from django.contrib.postgres.search import TrigramSimilarity
from django.db.models import Case, DecimalField, Exists, ExpressionWrapper, F, IntegerField, OuterRef, Q, Sum, When
from django.db.models.functions import Coalesce
from django.utils import timezone

from content_collections.selectors import get_collection_queryset
from games.models import Game, GameGenre, GameLog, Genre as IgdbGenre, UserGame
from games.serializers import GameSerializer, TypedGameSerializer
from movies.models import Genre as TmdbGenre, Movie, MovieGenre, MovieLog, MoviePerson, UserMovie
from movies.serializers import MovieSerializer, TypedMovieSerializer
from people.models import UserPerson
from proxy.functions import get_proxy_url
from shows.models import Episode, EpisodePerson, SeasonPerson, Show, ShowGenre, ShowPerson, ShowLog, UserEpisode, UserSeason, UserShow
from shows.selectors import annotate_watched_episodes_count
from shows.serializers import EpisodeShowSerializer, TypedShowSerializer
from users.functions import is_user_available
from users.models import User, UserFollow
from users.serializers import UserInfoSerializer, UserSerializer
from users.services.activity import visible_activity_events
from users.services.plans import plan_entry_dates
from utils.constants import EPISODE_NOT_WATCHED_SCORE, MINUTES_IN_HOUR, TMDB_POSTER_PATH_PREFIX, TMDB_POSTER_PREVIEW_PATH_PREFIX, TYPE_MOVIE, TYPE_SHOW
from utils.models import Round


class InvalidRandomCountError(Exception):
    pass


def get_user_profile_payload(request, user):
    is_available = is_user_available(request.user, user)
    if not is_available:
        return {'username': user.username, 'is_available': False}

    try:
        is_followed = UserFollow.objects.get(
            user=request.user,
            followed_user=user,
        ).is_following
    except (UserFollow.DoesNotExist, TypeError):
        is_followed = False

    games_count = _get_user_games(user).count()
    movies_count = _get_user_movies(user).count()
    shows_count = _get_user_shows_base(user).count()
    now = timezone.now()
    collections = get_collection_queryset('list', request.user, author=user)
    payload = {
        'is_available': True,
        'is_followed': is_followed,
        'joined_year': user.date_joined.year,
        'games_count': games_count,
        'movies_count': movies_count,
        'shows_count': shows_count,
        'activity_count_30d': visible_activity_events(user, now - timedelta(days=30), now).count(),
        'collections_count': collections.order_by().values('pk').count(),
        'followed_users_count': UserFollow.objects.filter(user=user, is_following=True).count(),
        'items_count': games_count + movies_count + shows_count,
    }
    payload.update(UserInfoSerializer(user, context={'request': request}).data)
    return payload


def get_user_friends_list(user):
    return User.objects.filter(
        id__in=UserFollow.objects.filter(user=user, is_following=True).values('followed_user')
    ).values('id', 'username', 'gender')


def get_user_games_list(user):
    statuses = dict(UserGame.STATUS_CHOICES)
    return [
        {
            'slug': row['game__igdb_slug'] or '',
            'name': row['game__igdb_name'],
            'poster': row['game__igdb_cover_url'],
            'game_status': row['game__igdb_game_status'],
            'release_date': row['game__igdb_release_date'],
            'release_date_display': row['game__igdb_release_date_display'],
            'status': statuses.get(row['status']),
            'score': row['score'],
            'review': row['review'],
            'spent_time': row['spent_time'],
        }
        for row in _get_user_games(user).values(
            'status', 'score', 'review', 'spent_time',
            'game__igdb_slug', 'game__igdb_name', 'game__igdb_cover_url', 'game__igdb_game_status',
            'game__igdb_release_date', 'game__igdb_release_date_display',
        )
    ]


def _get_profile_poster_url(request, poster_url):
    if poster_url and poster_url.startswith(f'{TMDB_POSTER_PATH_PREFIX}/'):
        poster_url = poster_url.replace(TMDB_POSTER_PATH_PREFIX, TMDB_POSTER_PREVIEW_PATH_PREFIX, 1)
    return get_proxy_url(request, poster_url)


PLAN_REMINDER_POOL_PER_TYPE = 30
PLAN_REMINDER_LIMIT = 6


def get_plan_reminders(request):
    user = request.user
    today = timezone.localdate()
    games = UserGame.objects.filter(
        user=user, status=UserGame.STATUS_GOING, score=0, spent_time=0,
        game__igdb_release_date__lte=today,
    ).exclude(game__igdb_slug='')
    movies = UserMovie.objects.filter(
        user=user, status=UserMovie.STATUS_GOING, score=0, watch_count=0,
        movie__tmdb_release_date__lte=today,
    )
    shows = UserShow.objects.filter(
        user=user, status=UserShow.STATUS_GOING, score=0, show__tmdb_release_date__lte=today,
    ).exclude(
        show_id__in=UserEpisode.objects.filter(
            user=user, score__gt=EPISODE_NOT_WATCHED_SCORE,
        ).values('episode__tmdb_season__tmdb_show_id'),
    ).exclude(
        show_id__in=UserSeason.objects.filter(user=user, score__gt=0).values('season__tmdb_show_id'),
    )

    candidates = []
    for media, planned, log, started in (
        ('game', games, GameLog, (UserGame.STATUS_PLAYING, UserGame.STATUS_COMPLETED, UserGame.STATUS_STOPPED)),
        ('movie', movies, MovieLog, (UserMovie.STATUS_WATCHED, UserMovie.STATUS_STOPPED)),
        ('show', shows, ShowLog, (UserShow.STATUS_WATCHING, UserShow.STATUS_WATCHED, UserShow.STATUS_STOPPED)),
    ):
        # Moving a started title back to plans should not make it a first-time suggestion.
        labels = dict(planned.model.STATUS_CHOICES)
        previous = log.objects.filter(
            user=user, action_type=log.ACTION_TYPE_STATUS,
            action_result__in=(*started, *(labels[status] for status in started)),
        )
        key = f'{media}_id'
        planned = planned.exclude(**{f'{key}__in': previous.values(key)})
        entered = plan_entry_dates(planned, log, media, user)
        entries = (
            (entered.get(pk, updated), media, pk)
            for pk, updated in planned.values_list(key, 'updated_at')
        )
        candidates.extend(nsmallest(PLAN_REMINDER_POOL_PER_TYPE, entries))

    selected = random.sample(candidates, min(PLAN_REMINDER_LIMIT, len(candidates)))
    titles = {
        media: model.objects.in_bulk([pk for _, kind, pk in selected if kind == media])
        for media, model in (('game', Game), ('movie', Movie), ('show', Show))
    }
    result = []
    for added, media, pk in selected:
        title = titles[media][pk]
        result.append({
            'type': media,
            'id': title.igdb_slug if media == 'game' else title.tmdb_id,
            'name': str(title),
            'poster': title.igdb_cover_url if media == 'game' else _get_profile_poster_url(request, title.tmdb_poster_path),
            'planned_at': timezone.localdate(added),
        })
    return result


def get_user_movies_list(request, user):
    statuses = dict(UserMovie.STATUS_CHOICES)
    return [
        {
            'tmdb_id': row['movie__tmdb_id'],
            'name': row['movie__tmdb_name'],
            'poster': _get_profile_poster_url(request, row['movie__tmdb_poster_path']),
            'release_date': row['movie__tmdb_release_date'],
            'status': statuses.get(row['status']),
            'score': row['score'],
            'review': row['review'],
        }
        for row in _get_user_movies(user).values(
            'status', 'score', 'review', 'movie__tmdb_id', 'movie__tmdb_name', 'movie__tmdb_poster_path',
            'movie__tmdb_release_date',
        )
    ]


def get_user_shows_list(request, user):
    statuses = dict(UserShow.STATUS_CHOICES)
    return [
        {
            'tmdb_id': row['show__tmdb_id'],
            'name': row['show__tmdb_name'],
            'poster': _get_profile_poster_url(request, row['show__tmdb_poster_path']),
            'release_date': row['show__tmdb_release_date'],
            'status': statuses.get(row['status']),
            'score': row['score'],
            'review': row['review'],
            'spent_time': row['spent_time'],
            'watched_episodes_count': row['watched_episodes_count'],
            'episodes_count': row['show__tmdb_number_of_episodes'],
        }
        for row in _get_user_shows(user).values(
            'status', 'score', 'review', 'spent_time', 'watched_episodes_count',
            'show__tmdb_id', 'show__tmdb_name', 'show__tmdb_poster_path', 'show__tmdb_number_of_episodes',
            'show__tmdb_release_date',
        )
    ]


def get_user_tracked_people(request, user):
    viewer_movies = []
    viewer_shows = []
    if request.user.is_authenticated:
        viewer_movies = _get_user_movies(request.user).select_related('movie')
        viewer_shows = _get_user_shows_base(request.user).select_related('show')
    return _get_tracked_people(request, user, viewer_movies, viewer_shows)


def _calendar_sources(user):
    games = Game.objects.annotate(release_date=F('igdb_release_date'))
    movies = Movie.objects.all()
    shows = Show.objects.all()
    if user is not None:
        games = games.filter(
            Q(usergame__user=user)
            & ~Q(
                usergame__user=user,
                usergame__status__in=[UserGame.STATUS_NOT_PLAYED, UserGame.STATUS_STOPPED],
            )
        )
        movies = movies.filter(Q(usermovie__user=user)).exclude(
            usermovie__user=user,
            usermovie__status__in=[UserMovie.STATUS_NOT_WATCHED, UserMovie.STATUS_STOPPED],
        ).distinct()
        shows = shows.filter(Q(usershow__user=user)).exclude(
            usershow__user=user,
            usershow__status__in=[UserShow.STATUS_NOT_WATCHED, UserShow.STATUS_STOPPED],
        )

    return games, movies, Episode.objects.filter(tmdb_season__tmdb_show__in=shows)


def get_release_count(day, user=None):
    games, movies, episodes = _calendar_sources(user)
    # Coinciding theatrical and digital releases share a single calendar entry.
    return (
        games.filter(release_date=day, igdb_release_date_format=Game.IGDB_RELEASE_DATE_FORMAT_EXACT).count()
        + movies.filter(Q(tmdb_release_date=day) | Q(tmdb_digital_release_date=day)).count()
        + episodes.filter(tmdb_release_date=day).count()
    )


def get_release_calendar(request, user=None):
    today = datetime.today().date()
    calendar = collections.defaultdict(dict)
    games, movies, episodes = _calendar_sources(user)
    games = games.filter(release_date__gte=today)
    movies = movies.filter(Q(tmdb_release_date__gte=today) | Q(tmdb_digital_release_date__gte=today))
    for game in _order_game_calendar_releases(games):
        _get_calendar_date(calendar, game.release_date)['games'].append(GameSerializer(game).data)
    for movie in movies:
        _add_movie_calendar_releases(calendar, movie, today)
    episodes = episodes.select_related('tmdb_season', 'tmdb_season__tmdb_show').filter(tmdb_release_date__gte=today)
    for episode in episodes:
        _get_calendar_date(calendar, episode.tmdb_release_date)['episodes'].append(
            EpisodeShowSerializer(episode, context={'request': request}).data
        )
    return dict(sorted(calendar.items()))


def get_random_genres():
    def get_genres(model, relation, name_field):
        genres = model.objects.filter(Exists(relation.objects.filter(genre_id=OuterRef('pk'))))
        return [
            {'id': genre_id, 'label': name}
            for genre_id, name in genres.order_by(name_field).values_list('pk', name_field)
        ]

    return {
        'games': get_genres(IgdbGenre, GameGenre, 'igdb_name'),
        'movies': get_genres(TmdbGenre, MovieGenre, 'tmdb_name'),
        'shows': get_genres(TmdbGenre, ShowGenre, 'tmdb_name'),
    }


def _filter_random_genres(entries, genre_ids, relation, item_field, all_from_db):
    if not genre_ids:
        return entries
    entry_field = 'pk' if all_from_db else item_field
    matching_items = relation.objects.filter(genre_id__in=genre_ids).values(item_field)
    return entries.filter(**{f'{entry_field}__in': matching_items})


def get_random_entries(
    request, categories, count_value, ended_only=False, all_from_db=False, other_user=None, genre_ids=None,
):
    try:
        count = int(count_value)
    except (TypeError, ValueError) as error:
        raise InvalidRandomCountError from error
    if count < 1 or count > 100:
        raise InvalidRandomCountError

    if other_user is not None:
        all_from_db = False

    today = datetime.today().date()
    user = request.user
    genre_ids = genre_ids or {}
    pools = {}
    if 'games' in categories:
        games = _get_random_games(user, today, all_from_db, other_user)
        pools['game'] = (
            _filter_random_genres(games, genre_ids.get('games'), GameGenre, 'game_id', all_from_db),
            TypedGameSerializer,
        )
    if 'movies' in categories:
        movies = _get_random_movies(user, today, all_from_db, other_user)
        pools['movie'] = (
            _filter_random_genres(movies, genre_ids.get('movies'), MovieGenre, 'movie_id', all_from_db),
            TypedMovieSerializer,
        )
    if 'shows' in categories:
        shows = _get_random_shows(user, today, ended_only, all_from_db, other_user)
        pools['show'] = (
            _filter_random_genres(shows, genre_ids.get('shows'), ShowGenre, 'show_id', all_from_db),
            TypedShowSerializer,
        )

    counts = [entries.count() for entries, _ in pools.values()]
    sample_size = min(count, sum(counts))
    if not sample_size:
        return []
    choices = collections.Counter(random.sample(list(pools), counts=counts, k=sample_size))

    result = []
    for category, size in choices.items():
        entries, serializer = pools[category]
        selected = entries.order_by('?')[:size]
        if not all_from_db:
            selected = [getattr(item, category) for item in selected.select_related(category)]
        result += serializer(selected, many=True, context={'request': request}).data
    random.shuffle(result)
    return result


def search_users(query):
    users = User.objects.annotate(similarity=TrigramSimilarity('username', query)) \
        .filter(similarity__gt=0.1).order_by('-similarity')
    return UserSerializer(users, many=True).data


def get_random_partner_candidates(user):
    active_follows = UserFollow.objects.filter(is_following=True)
    followed_user_ids = active_follows.filter(user=user).values('followed_user_id')
    follower_ids = active_follows.filter(followed_user=user).values('user_id')
    return User.objects.filter(is_active=True, id__in=followed_user_ids).filter(
        Q(privacy=User.PRIVACY_ALL)
        | Q(privacy=User.PRIVACY_FOLLOWED, id__in=follower_ids)
    ).exclude(id=user.id)


def get_random_partners(user, query=''):
    users = get_random_partner_candidates(user)
    if query:
        users = users.filter(username__icontains=query[:150])
    return [
        {'id': item['id'], 'label': item['username']}
        for item in users.order_by('username').values('id', 'username')[:50]
    ]


def _get_user_games(user):
    return UserGame.objects.exclude(status=UserGame.STATUS_NOT_PLAYED) \
        .filter(user=user).order_by('-updated_at')


def _get_user_movies(user):
    return UserMovie.objects.exclude(status=UserMovie.STATUS_NOT_WATCHED) \
        .filter(user=user).order_by('-updated_at')


def _get_user_shows_base(user):
    return UserShow.objects.exclude(status=UserShow.STATUS_NOT_WATCHED) \
        .filter(user=user).order_by('-updated_at')


def _get_user_shows(user):
    return annotate_watched_episodes_count(_get_user_shows_base(user), user) \
        .annotate(watched_episodes_time=Coalesce(
            Sum(
                Case(
                    When(show__season__episode__tmdb_runtime=0, then='show__tmdb_episode_runtime'),
                    default='show__season__episode__tmdb_runtime',
                ),
                filter=Q(show__season__episode__userepisode__user=user)
                & ~Q(show__season__episode__userepisode__score=-1),
            ),
            0,
        )).annotate(spent_time=ExpressionWrapper(
            Round(1.0 * F('watched_episodes_time') / MINUTES_IN_HOUR),
            output_field=DecimalField(),
        ))


def _get_tracked_people(request, profile_user, viewer_movies, viewer_shows):
    tracked_people = list(UserPerson.objects.select_related('person').filter(user=profile_user))
    if not tracked_people:
        return []

    person_ids = [item.person_id for item in tracked_people]
    marked_movies = {
        item.movie_id: {
            'type': TYPE_MOVIE,
            'id': item.movie.tmdb_id,
            'name': item.movie.display_name or 'Без названия',
            'year': item.movie.tmdb_release_date.year if item.movie.tmdb_release_date else None,
            '_updated_at': item.updated_at,
        }
        for item in viewer_movies
    }
    marked_shows = {
        item.show_id: {
            'type': TYPE_SHOW,
            'id': item.show.tmdb_id,
            'name': item.show.display_name or 'Без названия',
            'year': item.show.tmdb_release_date.year if item.show.tmdb_release_date else None,
            '_updated_at': item.updated_at,
        }
        for item in viewer_shows
    }
    project_keys = collections.defaultdict(set)
    for person_id, movie_id in MoviePerson.objects.filter(
            person_id__in=person_ids, movie_id__in=marked_movies).values_list('person_id', 'movie_id'):
        project_keys[person_id].add((TYPE_MOVIE, movie_id))
    show_pairs = chain(
        ShowPerson.objects.filter(
            person_id__in=person_ids, show_id__in=marked_shows,
        ).values_list('person_id', 'show_id'),
        SeasonPerson.objects.filter(
            person_id__in=person_ids, season__tmdb_show_id__in=marked_shows,
        ).values_list('person_id', 'season__tmdb_show_id'),
        EpisodePerson.objects.filter(
            person_id__in=person_ids,
            episode__tmdb_season__tmdb_show_id__in=marked_shows,
        ).values_list('person_id', 'episode__tmdb_season__tmdb_show_id'),
    )
    for person_id, show_id in show_pairs:
        project_keys[person_id].add((TYPE_SHOW, show_id))

    projects_by_key = {
        **{(TYPE_MOVIE, key): value for key, value in marked_movies.items()},
        **{(TYPE_SHOW, key): value for key, value in marked_shows.items()},
    }
    result = []
    for user_person in tracked_people:
        person = user_person.person
        projects = sorted(
            (projects_by_key[key] for key in project_keys[person.id]),
            key=lambda project: project['_updated_at'],
            reverse=True,
        )
        result.append({
            'id': person.id,
            'tmdb_id': person.tmdb_id,
            'name': person.name,
            'profile_path': get_proxy_url(request, person.tmdb_profile_path),
            'birthday': person.tmdb_birthday.isoformat() if person.tmdb_birthday else None,
            'life_years': _format_person_life_years(person),
            'projects': [
                {key: value for key, value in project.items() if key != '_updated_at'}
                for project in projects
            ],
        })
    return result


def _get_calendar_date(calendar, release_date):
    key = str(release_date)
    if not calendar[key]:
        calendar[key] = collections.defaultdict(list)
    return calendar[key]


def _add_movie_calendar_releases(calendar, movie, today):
    data = dict(MovieSerializer(movie).data)
    if movie.tmdb_release_date and movie.tmdb_release_date >= today:
        _get_calendar_date(calendar, movie.tmdb_release_date)['movies'].append({
            **data,
            'calendar_release_type': 'theatrical',
        })
    if movie.tmdb_digital_release_date and movie.tmdb_digital_release_date >= today \
            and movie.tmdb_digital_release_date != movie.tmdb_release_date:
        _get_calendar_date(calendar, movie.tmdb_digital_release_date)['movies'].append({
            **data,
            'calendar_release_type': 'digital',
        })


def _order_game_calendar_releases(games):
    return games.annotate(calendar_release_precision=Case(
        When(igdb_release_date_format=Game.IGDB_RELEASE_DATE_FORMAT_EXACT, then=0),
        When(igdb_release_date_format=Game.IGDB_RELEASE_DATE_FORMAT_MONTH, then=1),
        When(igdb_release_date_format__in=[
            Game.IGDB_RELEASE_DATE_FORMAT_Q1,
            Game.IGDB_RELEASE_DATE_FORMAT_Q2,
            Game.IGDB_RELEASE_DATE_FORMAT_Q3,
            Game.IGDB_RELEASE_DATE_FORMAT_Q4,
        ], then=2),
        When(igdb_release_date_format=Game.IGDB_RELEASE_DATE_FORMAT_YEAR, then=3),
        When(igdb_release_date_format=Game.IGDB_RELEASE_DATE_FORMAT_TBD, then=4),
        default=5,
        output_field=IntegerField(),
    )).order_by('release_date', 'calendar_release_precision', 'igdb_name', 'id')


def _get_random_games(user, today, all_from_db, other_user=None):
    if all_from_db:
        return Game.objects.annotate(release_date=F('igdb_release_date')) \
            .filter(release_date__lte=today).exclude(
                usergame__user=user,
                usergame__status__in=[
                    UserGame.STATUS_PLAYING,
                    UserGame.STATUS_COMPLETED,
                    UserGame.STATUS_STOPPED,
                ],
            ).distinct()
    games = UserGame.objects.annotate(game_release_date=F('game__igdb_release_date')).filter(
        user=user,
        status=UserGame.STATUS_GOING,
        game_release_date__lte=today,
    )
    if other_user is not None:
        games = games.filter(game_id__in=UserGame.objects.filter(
            user=other_user,
            status=UserGame.STATUS_GOING,
        ).values('game_id'))
    return games


def _get_random_movies(user, today, all_from_db, other_user=None):
    if all_from_db:
        return Movie.objects.filter(tmdb_release_date__lte=today).exclude(
            usermovie__user=user,
            usermovie__status__in=[UserMovie.STATUS_WATCHED, UserMovie.STATUS_STOPPED],
        ).distinct()
    movies = UserMovie.objects.filter(
        user=user,
        status=UserMovie.STATUS_GOING,
        movie__tmdb_release_date__lte=today,
    )
    if other_user is not None:
        movies = movies.filter(movie_id__in=UserMovie.objects.filter(
            user=other_user,
            status=UserMovie.STATUS_GOING,
        ).values('movie_id'))
    return movies


def _get_random_shows(user, today, ended_only, all_from_db, other_user=None):
    if all_from_db:
        filters = {'tmdb_release_date__lte': today}
        if ended_only:
            filters['tmdb_status__in'] = [Show.TMDB_STATUS_ENDED, Show.TMDB_STATUS_CANCELED]
        return Show.objects.filter(**filters).exclude(
            usershow__user=user,
            usershow__status__in=[
                UserShow.STATUS_WATCHED,
                UserShow.STATUS_STOPPED,
                UserShow.STATUS_WATCHING,
            ],
        ).distinct()
    filters = {
        'user': user,
        'status': UserShow.STATUS_GOING,
        'show__tmdb_release_date__lte': today,
    }
    if ended_only:
        filters['show__tmdb_status__in'] = [Show.TMDB_STATUS_ENDED, Show.TMDB_STATUS_CANCELED]
    shows = UserShow.objects.filter(**filters)
    if other_user is not None:
        shows = shows.filter(show_id__in=UserShow.objects.filter(
            user=other_user,
            status=UserShow.STATUS_GOING,
        ).values('show_id'))
    return shows


def _format_person_life_years(person):
    birth_year = person.tmdb_birthday.year if person.tmdb_birthday else None
    death_year = person.tmdb_deathday.year if person.tmdb_deathday else None
    if birth_year:
        return f'{birth_year}–{death_year or "н.в."}'
    return str(death_year) if death_year else ''
