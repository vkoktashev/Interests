import collections
from datetime import datetime, timedelta
from typing import Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.core.paginator import Paginator
from django.db.models import (
    Avg,
    Case,
    Count,
    F,
    Max,
    OuterRef,
    QuerySet,
    Subquery,
    Sum,
    When,
)
from django.db.models.functions import Coalesce, ExtractYear, TruncDate
from django.utils import timezone

from analytics.services.records import media_records
from games.models import GameBeatTime, GameDeveloper, GameLog, UserGame
from movies.models import Movie, MovieLog, MoviePerson, MoviePersonLike, UserMovie
from people.models import Person
from shows.models import Episode, Show, ShowActorLike, ShowLog, UserEpisode, UserShow
from users.models import User
from users.services.activity import visible_activity_events
from utils.constants import EPISODE_NOT_WATCHED_SCORE, MINUTES_IN_HOUR


class InvalidPersonalityTypeError(Exception):
    pass


def resolve_user_timezone(tz_name: Optional[str]):
    if not tz_name:
        return timezone.get_current_timezone()
    try:
        return ZoneInfo(tz_name)
    except (ZoneInfoNotFoundError, ValueError):
        return timezone.get_current_timezone()


GENRE_MINIMUM = 3


def genre_scores(items, genre_field):
    genres = (
        items.filter(score__gt=0).values(name=F(genre_field))
        .exclude(name__isnull=True).exclude(name='')
        .annotate(count=Count('pk', distinct=True), average=Avg('score'))
        .filter(count__gte=GENRE_MINIMUM)
        .order_by('-average', '-count', 'name')[:10]
    )
    return [{**row, 'average': round(row['average'], 2)} for row in genres]


def get_user_stats(user, timezone_name=None, request=None):
    stats = {}
    user_timezone = resolve_user_timezone(timezone_name)
    user_games = UserGame.objects.exclude(status=UserGame.STATUS_NOT_PLAYED).filter(user=user)
    stats.update(calculate_games_stats(user_games))
    stats.update(calculate_movies_stats(user))
    stats.update(calculate_shows_stats(user))
    stats['records'] = media_records(user, request)
    stats['genre_minimum'] = GENRE_MINIMUM
    stats['games']['genre_scores'] = genre_scores(user_games, 'game__gamegenre__genre__igdb_name')
    stats['movies']['genre_scores'] = genre_scores(
        UserMovie.objects.filter(user=user).exclude(status=UserMovie.STATUS_NOT_WATCHED),
        'movie__moviegenre__genre__tmdb_name',
    )
    stats['episodes']['genre_scores'] = genre_scores(
        UserShow.objects.filter(user=user).exclude(status=UserShow.STATUS_NOT_WATCHED),
        'show__showgenre__genre__tmdb_name',
    )
    stats.update(calculate_personality_tops(user))
    stats.update(calculate_status_funnel(user))
    stats.update(calculate_scores_stats(user))
    stats.update(calculate_backlog_metrics(user, user_timezone))
    stats.update(calculate_activity_stats(user, user_timezone))
    return stats


def calculate_games_stats(user_games: QuerySet) -> dict:
    played_games = user_games.exclude(status=UserGame.STATUS_GOING)
    if user_games.exists():
        games_total_spent_time = user_games.aggregate(total_spent_time=Sum('spent_time'))['total_spent_time']

        games_genres_spent_time = user_games \
            .values(name=F('game__gamegenre__genre__igdb_name')) \
            .annotate(spent_time_percent=Sum('spent_time'))

        if games_total_spent_time > 0:
            for genre in games_genres_spent_time:
                genre['spent_time_percent'] = round(genre['spent_time_percent'] * 100 / games_total_spent_time, 1)

        played_games_by_years = played_games \
            .annotate(year=ExtractYear(F('game__igdb_release_date'))).values('year') \
            .annotate(count=Count('id')).exclude(year=None).order_by()
    else:
        games_total_spent_time = 0
        games_genres_spent_time = []
        played_games_by_years = []

    result = {'games': {
        'count': played_games.count(),
        'total_spent_time': games_total_spent_time,
        'genres': games_genres_spent_time,
        'years': played_games_by_years
    }}

    return result


def calculate_movies_stats(user: User) -> dict:
    watched_movies = UserMovie.objects.filter(user=user, status=UserMovie.STATUS_WATCHED)
    if watched_movies.exists():
        movies_total_spent_time = watched_movies.aggregate(
            total_time_spent=Sum(F('movie__tmdb_runtime') * F('watch_count'))
        ) \
            .get('total_time_spent')

        movies_genres_spent_time = watched_movies.values(name=F('movie__moviegenre__genre__tmdb_name')) \
            .annotate(spent_time_percent=Sum(F('movie__tmdb_runtime') * F('watch_count')))

        if movies_total_spent_time > 0:
            for genre in movies_genres_spent_time:
                genre['spent_time_percent'] = round(genre['spent_time_percent'] * 100 /
                                                    movies_total_spent_time, 1)

        movies_total_spent_time = round(movies_total_spent_time / MINUTES_IN_HOUR, 1)

        watched_movies_by_year = watched_movies.annotate(year=ExtractYear('movie__tmdb_release_date')) \
            .values('year').annotate(count=Count('id')).exclude(year=None).order_by()

    else:
        movies_total_spent_time = 0
        movies_genres_spent_time = []
        watched_movies_by_year = []

    result = {'movies': {
        'count': watched_movies.count(),
        'total_spent_time': movies_total_spent_time,
        'genres': movies_genres_spent_time,
        'years': watched_movies_by_year
    }}
    return result


def calculate_shows_stats(user: User) -> dict:
    watched_episodes = UserEpisode.objects.filter(user=user, score__gt=EPISODE_NOT_WATCHED_SCORE)
    if watched_episodes.exists():
        shows_total_spent_time = watched_episodes.aggregate(
            total_spent_time=Sum(
                Case(When(episode__tmdb_runtime=0, then='episode__tmdb_season__tmdb_show__tmdb_episode_runtime'),
                     default='episode__tmdb_runtime')))['total_spent_time']

        shows_genres_spent_time = watched_episodes \
            .values(name=F('episode__tmdb_season__tmdb_show__showgenre__genre__tmdb_name')) \
            .annotate(spent_time_percent=Sum(
            Case(When(episode__tmdb_runtime=0, then='episode__tmdb_season__tmdb_show__tmdb_episode_runtime'),
                 default='episode__tmdb_runtime')))

        for genre in shows_genres_spent_time:
            genre['spent_time_percent'] = round(genre['spent_time_percent'] * 100 /
                                                shows_total_spent_time, 1) if shows_total_spent_time != 0 else 0

        shows_total_spent_time = round(shows_total_spent_time / MINUTES_IN_HOUR, 1)

        watched_seasons_by_years = watched_episodes \
            .exclude(episode__tmdb_season__tmdb_season_number=0) \
            .annotate(year=ExtractYear('episode__tmdb_season__tmdb_air_date')) \
            .values('year') \
            .annotate(count=Count('episode__tmdb_season', distinct=True)) \
            .exclude(year=None).order_by()
    else:
        shows_total_spent_time = 0
        shows_genres_spent_time = []
        watched_seasons_by_years = []

    watched_shows_by_years = UserShow.objects.filter(user=user) \
        .exclude(status__in=[UserShow.STATUS_NOT_WATCHED, UserShow.STATUS_GOING]) \
        .annotate(year=ExtractYear('show__tmdb_release_date')) \
        .values('year').annotate(count=Count('id')).exclude(year=None).order_by()

    result = {'episodes': {
        'count': watched_episodes.count(),
        'total_spent_time': shows_total_spent_time,
        'genres': shows_genres_spent_time,
        'years': watched_shows_by_years,
        'season_years': watched_seasons_by_years
    }}
    return result


MOVIE_ROLES = {
    'actors': MoviePerson.ROLE_ACTOR,
    'directors': MoviePerson.ROLE_DIRECTOR,
}


def _movie_role(personality_type):
    try:
        return MOVIE_ROLES[personality_type]
    except KeyError as error:
        raise InvalidPersonalityTypeError from error


def _likes_per_person(rows):
    counts = rows.filter(person_id=OuterRef('pk')).values('person_id').annotate(total=Count('pk'))
    return Coalesce(Subquery(counts.values('total')), 0)


def _person_ranking(user, personality_type):
    role = _movie_role(personality_type)
    movies = MoviePersonLike.objects.filter(user=user, role=role)
    if role == MoviePerson.ROLE_ACTOR:
        # Count independently so multiple films and shows never multiply each other's rows.
        shows = ShowActorLike.objects.filter(user=user)
        ids = movies.values('person_id').union(shows.values('person_id'))
        people = Person.objects.filter(pk__in=ids).annotate(likes=_likes_per_person(movies) + _likes_per_person(shows))
    else:
        people = Person.objects.filter(moviepersonlike__user=user, moviepersonlike__role=role).annotate(
            likes=Count('moviepersonlike'),
        )
    return people.values('id', 'name', 'likes').order_by('-likes', 'name', 'id')


def get_top_personalities(user, personality_type, page_number=1):
    ranking = (calculate_top_developer_points(user) if personality_type == 'studios'
               else _person_ranking(user, personality_type))
    paginator = Paginator(ranking, 20)
    page = paginator.get_page(page_number)
    return {
        'results': list(page.object_list),
        'page': page.number,
        'page_size': paginator.per_page,
        'total': paginator.count,
    }


def get_liked_works(user, personality_type, person_id, *, include_shows=True):
    role = _movie_role(personality_type)
    fields = ('tmdb_id', 'tmdb_name', 'tmdb_original_name', 'tmdb_name_en', 'tmdb_original_language', 'tmdb_release_date')
    movies = Movie.objects.filter(
        moviepersonlike__user=user, moviepersonlike__person_id=person_id, moviepersonlike__role=role,
    ).only(*fields)
    works = [('movie', movie) for movie in movies]
    if include_shows and role == MoviePerson.ROLE_ACTOR:
        shows = Show.objects.filter(showactorlike__user=user, showactorlike__person_id=person_id).only(*fields)
        works.extend(('show', show) for show in shows)
    works.sort(key=lambda pair: (
        -(pair[1].tmdb_release_date or datetime.min.date()).toordinal(), pair[0], pair[1].tmdb_id,
    ))
    return [
        {'type': kind, 'id': work.tmdb_id, 'name': str(work),
         'year': work.tmdb_release_date.year if work.tmdb_release_date else None}
        for kind, work in works
    ]


def calculate_top_developer_points(user: User, limit: Optional[int] = None) -> list:
    developers_points = collections.defaultdict(int)

    games_developers = GameDeveloper.objects \
        .filter(game__usergame__user=user,
                developer__is_publisher=False,
                game__usergame__score__gt=0,
                game__usergame__status__in=[
                    UserGame.STATUS_PLAYING,
                    UserGame.STATUS_COMPLETED,
                    UserGame.STATUS_STOPPED,
                ]) \
        .values('developer__igdb_id', 'developer__name') \
        .annotate(points=Sum('game__usergame__score'))

    for item in games_developers:
        name = item.get('developer__name')
        points = int(item.get('points') or 0)
        if not name:
            continue
        developers_points[name] += points

    top_developers = [{'name': name, 'points': points} for name, points in developers_points.items()]
    top_developers.sort(key=lambda entry: (-entry['points'], entry['name']))
    if limit is not None:
        top_developers = top_developers[:limit]

    return top_developers


def calculate_personality_tops(user: User) -> dict:
    top_actors = list(_person_ranking(user, 'actors')[:10])
    top_directors = list(_person_ranking(user, 'directors')[:10])
    top_developers = calculate_top_developer_points(user, limit=10)

    return {'top_actors': top_actors, 'top_directors': top_directors, 'top_developers': top_developers}


def calculate_status_funnel(user: User) -> dict:
    games = UserGame.objects.filter(user=user)
    movies = UserMovie.objects.filter(user=user)
    shows = UserShow.objects.filter(user=user)

    return {
        'status_funnel': {
            'games': {
                'planned': games.filter(status=UserGame.STATUS_GOING).count(),
                'in_progress': games.filter(status=UserGame.STATUS_PLAYING).count(),
                'completed': games.filter(status=UserGame.STATUS_COMPLETED).count(),
                'dropped': games.filter(status=UserGame.STATUS_STOPPED).count(),
            },
            'movies': {
                'planned': movies.filter(status=UserMovie.STATUS_GOING).count(),
                'in_progress': 0,
                'completed': movies.filter(status=UserMovie.STATUS_WATCHED).count(),
                'dropped': movies.filter(status=UserMovie.STATUS_STOPPED).count(),
            },
            'shows': {
                'planned': shows.filter(status=UserShow.STATUS_GOING).count(),
                'in_progress': shows.filter(status=UserShow.STATUS_WATCHING).count(),
                'completed': shows.filter(status=UserShow.STATUS_WATCHED).count(),
                'dropped': shows.filter(status=UserShow.STATUS_STOPPED).count(),
            },
        }
    }


def calculate_scores_stats(user: User) -> dict:
    games_scores = list(UserGame.objects.exclude(status=UserGame.STATUS_NOT_PLAYED)
                        .filter(user=user, score__gt=0).values_list('score', flat=True))
    movies_scores = list(UserMovie.objects.exclude(status=UserMovie.STATUS_NOT_WATCHED)
                         .filter(user=user, score__gt=0).values_list('score', flat=True))
    shows_scores = list(UserShow.objects.exclude(status=UserShow.STATUS_NOT_WATCHED)
                        .filter(user=user, score__gt=0).values_list('score', flat=True))

    overall_scores = games_scores + movies_scores + shows_scores

    def to_average(scores):
        if not scores:
            return 0
        return round(sum(scores) / len(scores), 1)

    def to_distribution(scores):
        score_counter = collections.Counter(scores)
        return [{'score': score, 'count': score_counter.get(score, 0)} for score in range(1, 11)]

    return {
        'scores': {
            'overall_average': to_average(overall_scores),
            'games': {
                'average': to_average(games_scores),
                'distribution': to_distribution(games_scores),
            },
            'movies': {
                'average': to_average(movies_scores),
                'distribution': to_distribution(movies_scores),
            },
            'shows': {
                'average': to_average(shows_scores),
                'distribution': to_distribution(shows_scores),
            },
        }
    }


def _plan_dates(planned, log_model, media, release_field, user):
    # Every edit updates updated_at, but only status changes restart the time in plans.
    going = planned.model.STATUS_GOING
    transitions = log_model.objects.filter(
        user=user,
        action_type=log_model.ACTION_TYPE_STATUS,
        action_result__in=(going, dict(planned.model.STATUS_CHOICES)[going]),
    ).values(f'{media}_id').annotate(entered=Max('created'))
    entered = {row[f'{media}_id']: row['entered'] for row in transitions}
    return [
        (entered.get(media_id, updated_at), release_date)
        for media_id, updated_at, release_date in planned.values_list(
            f'{media}_id', 'updated_at', f'{media}__{release_field}',
        )
    ]


def calculate_backlog_metrics(user: User, user_timezone=None) -> dict:
    effective_timezone = user_timezone or timezone.get_current_timezone()
    now = timezone.now()
    today = timezone.localdate(now, timezone=effective_timezone)

    planned_games = UserGame.objects.filter(
        user=user,
        status=UserGame.STATUS_GOING,
        game__igdb_release_date__lte=today,
    )
    planned_movies = UserMovie.objects.filter(
        user=user,
        status=UserMovie.STATUS_GOING,
        movie__tmdb_release_date__lte=today,
    )
    planned_shows = UserShow.objects.filter(
        user=user,
        status=UserShow.STATUS_GOING,
        show__tmdb_release_date__lte=today,
    )
    eligible_shows = UserShow.objects.filter(
        user=user,
        show__tmdb_release_date__lte=today,
    ).exclude(
        status__in=[UserShow.STATUS_NOT_WATCHED, UserShow.STATUS_STOPPED]
    )

    def average_age_days(values):
        age_seconds = []
        for added_at, release_date in values:
            if added_at is None or release_date is None:
                continue

            release_datetime = timezone.make_aware(
                datetime.combine(release_date, datetime.min.time()),
                effective_timezone,
            )
            # min(time since addition, time since release) starts at the later timestamp.
            age_started_at = max(added_at, release_datetime)
            age_seconds.append(max(0, (now - age_started_at).total_seconds()))

        if not age_seconds:
            return 0
        return round(sum(age_seconds) / len(age_seconds) / 86400, 1)

    games_age_values = _plan_dates(planned_games, GameLog, 'game', 'igdb_release_date', user)
    movies_age_values = _plan_dates(planned_movies, MovieLog, 'movie', 'tmdb_release_date', user)
    shows_age_values = _plan_dates(planned_shows, ShowLog, 'show', 'tmdb_release_date', user)
    all_age_values = games_age_values + movies_age_values + shows_age_values

    movies_minutes = planned_movies.aggregate(total=Sum('movie__tmdb_runtime')).get('total') or 0

    planned_game_ids = planned_games.values('game_id')
    beat_times = GameBeatTime.objects.filter(
        game_id__in=planned_game_ids,
        type__in=[GameBeatTime.TYPE_EXTRA, GameBeatTime.TYPE_MAIN],
        hours__gt=0,
    ).values('game_id', 'source', 'type', 'hours')

    game_hours_by_id = {}
    for row in beat_times:
        gid = row['game_id']
        source = row['source']
        beat_type = row['type']
        hours = float(row['hours'])
        existing = game_hours_by_id.get(gid)
        if existing is None:
            game_hours_by_id[gid] = (hours, source, beat_type)
        else:
            _, ex_source, ex_type = existing
            # Priority: HLTB extra > IGDB extra > HLTB main > IGDB main
            def _rank(s, t):
                return (t == GameBeatTime.TYPE_EXTRA, s == GameBeatTime.SOURCE_HLTB)
            if _rank(source, beat_type) > _rank(ex_source, ex_type):
                game_hours_by_id[gid] = (hours, source, beat_type)

    games_hours = round(sum(h for h, _, _ in game_hours_by_id.values()), 1)

    eligible_show_ids = eligible_shows.values('show_id')

    eligible_episodes = Episode.objects.filter(
        tmdb_season__tmdb_show_id__in=eligible_show_ids,
        tmdb_season__tmdb_season_number__gt=0,
        tmdb_release_date__lte=today,
    )

    watched_episode_ids = UserEpisode.objects.filter(
        user=user, score__gt=EPISODE_NOT_WATCHED_SCORE,
    ).values('episode_id')

    shows_minutes = eligible_episodes.exclude(id__in=watched_episode_ids).aggregate(
        total=Sum(
            Case(
                When(tmdb_runtime=0, then='tmdb_season__tmdb_show__tmdb_episode_runtime'),
                default='tmdb_runtime'
            )
        )
    ).get('total') or 0

    movies_hours = round(movies_minutes / MINUTES_IN_HOUR, 1)
    shows_hours = round(shows_minutes / MINUTES_IN_HOUR, 1)

    counts = {
        'games': len(games_age_values),
        'movies': len(movies_age_values),
        'shows': len(shows_age_values),
    }

    return {
        'backlog': {
            'counts': {
                **counts,
                'total': counts['games'] + counts['movies'] + counts['shows'],
            },
            'average_age_days': {
                'games': average_age_days(games_age_values),
                'movies': average_age_days(movies_age_values),
                'shows': average_age_days(shows_age_values),
                'overall': average_age_days(all_age_values),
            },
            'estimated_hours_to_close': {
                'games': games_hours,
                'movies': movies_hours,
                'shows': shows_hours,
                'total': round(games_hours + movies_hours + shows_hours, 1),
            },
        }
    }


def calculate_activity_stats(user: User, user_timezone=None) -> dict:
    effective_timezone = user_timezone or timezone.get_current_timezone()
    today = timezone.localdate(timezone=effective_timezone)
    period_start = today - timedelta(days=364)
    period_end_exclusive = today + timedelta(days=1)
    period_start_dt = timezone.make_aware(
        datetime.combine(period_start, datetime.min.time()),
        timezone=effective_timezone,
    )
    period_end_dt = timezone.make_aware(
        datetime.combine(period_end_exclusive, datetime.min.time()),
        timezone=effective_timezone,
    )
    daily = (
        visible_activity_events(user, period_start_dt, period_end_dt)
        .values(day=TruncDate('updated_at', tzinfo=effective_timezone))
        .annotate(events=Count('pk'))
    )
    events_by_date = {row['day']: row['events'] for row in daily}

    active_dates = set(events_by_date)
    sorted_dates = sorted(active_dates)
    longest_streak = 0
    previous_date = None
    current_chain = 0
    for current_date in sorted_dates:
        if previous_date is not None and (current_date - previous_date).days == 1:
            current_chain += 1
        else:
            current_chain = 1
        longest_streak = max(longest_streak, current_chain)
        previous_date = current_date

    current_streak = 0
    day_cursor = today
    if day_cursor not in active_dates:
        day_cursor -= timedelta(days=1)
    while day_cursor in active_dates:
        current_streak += 1
        day_cursor -= timedelta(days=1)

    days = []
    day_cursor = period_start
    while day_cursor <= today:
        days.append({
            'date': day_cursor.isoformat(),
            'count': events_by_date.get(day_cursor, 0),
        })
        day_cursor += timedelta(days=1)

    return {
        'activity': {
            'days': days,
            'period': {
                'start': period_start.isoformat(),
                'end': today.isoformat(),
            },
            'total_events': sum(events_by_date.values()),
            'active_days': len(active_dates),
            'streak': {
                'current': current_streak,
                'longest': longest_streak,
            },
        }
    }

