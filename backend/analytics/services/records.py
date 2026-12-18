from django.db.models import Case, F, Sum, When

from games.models import UserGame
from movies.models import UserMovie
from proxy.functions import get_proxy_url
from shows.models import Show, UserEpisode, UserShow


def media_records(user, request):
    games = UserGame.objects.filter(user=user).exclude(
        status__in=[UserGame.STATUS_NOT_PLAYED, UserGame.STATUS_GOING],
    ).exclude(game__igdb_slug='').select_related('game')
    movies = UserMovie.objects.filter(user=user, status=UserMovie.STATUS_WATCHED).select_related('movie')
    shows = UserShow.objects.filter(user=user, status=UserShow.STATUS_WATCHED).select_related('show')
    records = []

    def add(kind, media_type, item, value):
        game = media_type == 'game'
        records.append({
            'kind': kind,
            'type': media_type,
            'id': item.igdb_slug if game else item.tmdb_id,
            'title': str(item) if game else item.display_name,
            'poster': get_proxy_url(request, item.igdb_cover_url if game else item.tmdb_poster_path),
            'value': value,
        })

    played = games.filter(spent_time__gt=0).order_by('-spent_time', 'game_id').first()
    if played:
        add('game_hours', 'game', played.game, float(played.spent_time))

    longest = movies.filter(movie__tmdb_runtime__gt=0).order_by('-movie__tmdb_runtime', 'movie_id').first()
    if longest:
        add('movie_minutes', 'movie', longest.movie, longest.movie.tmdb_runtime)

    series = (
        UserEpisode.objects.filter(user=user, score__gte=0)
        .values(show_id=F('episode__tmdb_season__tmdb_show_id'))
        .annotate(minutes=Sum(Case(
            When(episode__tmdb_runtime=0, then='episode__tmdb_season__tmdb_show__tmdb_episode_runtime'),
            default='episode__tmdb_runtime',
        )))
        .filter(minutes__gt=0).order_by('-minutes', 'show_id').first()
    )
    if series:
        add('show_minutes', 'show', Show.objects.get(pk=series['show_id']), series['minutes'])

    oldest = []
    for media_type, queryset, date_field in (
        ('game', games.filter(status=UserGame.STATUS_COMPLETED), 'igdb_release_date'),
        ('movie', movies, 'tmdb_release_date'),
        ('show', shows, 'tmdb_release_date'),
    ):
        field = f'{media_type}__{date_field}'
        row = queryset.filter(**{f'{field}__isnull': False}).order_by(field, 'pk').first()
        if row:
            item = getattr(row, media_type)
            oldest.append((getattr(item, date_field), media_type, item))
    if oldest:
        released, media_type, item = min(oldest, key=lambda entry: entry[0])
        add('oldest', media_type, item, released.year)

    repeated = movies.filter(watch_count__gt=1).order_by('-watch_count', 'movie_id').first()
    if repeated:
        add('movie_views', 'movie', repeated.movie, repeated.watch_count)
    return records
