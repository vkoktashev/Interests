from django.db.models import Case, CharField, F, OuterRef, Subquery, Value, When
from django.db.models.functions import Coalesce, NullIf

from games.integrations.igdb import format_igdb_image_url
from games.models import Game, GameScreenshot
from movies.models import Movie
from proxy.functions import get_proxy_url
from shows.models import Episode, Season, Show
from users.models import ActivityItem


def _images():
    screenshot = GameScreenshot.objects.filter(game_id=OuterRef('pk')).exclude(
        image='',
    ).order_by('sort_order', 'pk').values('image')[:1]
    games = Game.objects.annotate(
        background=Coalesce(Subquery(screenshot), F('igdb_cover_url')),
    )
    sources = {'game': games}
    for kind, model, prefix in (
        ('movie', Movie, ''),
        ('show', Show, ''),
        ('season', Season, 'tmdb_show__'),
        ('episode', Episode, 'tmdb_season__tmdb_show__'),
    ):
        sources[kind] = model.objects.annotate(background=Coalesce(
            NullIf(F(prefix + 'tmdb_backdrop_path'), Value('')),
            F(prefix + 'tmdb_poster_path'),
        ))
    return sources


def selected_background(kind, object_id):
    if kind == 'screenshot':
        path = GameScreenshot.objects.filter(pk=object_id).values_list('image', flat=True).first()
        return format_igdb_image_url(path, '1080p')
    path = _images()[kind].filter(pk=object_id).values_list('background', flat=True).first()
    return format_igdb_image_url(path, '1080p') if kind == 'game' else path


def latest_background(user):
    sources = _images()
    # Resolve the current feed at read time so hidden events never supply a public image.
    image = Case(*[
        When(event__target_type=kind, then=Subquery(
            source.filter(pk=OuterRef('target_id')).values('background')[:1],
        ))
        for kind, source in sources.items()
    ], output_field=CharField())
    latest = ActivityItem.objects.filter(
        event__user=user, event__hidden=False, event__target_type__in=sources,
    ).exclude(changes={}).annotate(
        background=NullIf(image, Value('')),
    ).filter(background__isnull=False).order_by(
        '-event__updated_at', '-event_id', '-pk',
    ).values_list('event__target_type', 'background').first()
    if not latest:
        return None
    kind, path = latest
    return format_igdb_image_url(path, '1080p') if kind == 'game' else path


def profile_background_url(request, user):
    if user.background_mode == 'activity':
        path = latest_background(user)
    elif user.background_mode == 'manual':
        path = user.backdrop_path
    else:
        return None
    if not path:
        return None
    if path.startswith(('http://image.tmdb.org/', 'https://image.tmdb.org/')):
        return get_proxy_url(request, path.replace('http://', 'https://', 1))
    return path if path.startswith('https://') else None


def with_activity_background(request, data=None):
    if request.user.background_mode != 'activity':
        return data
    return {**(data or {}), 'personal_background': profile_background_url(request, request.user)}
