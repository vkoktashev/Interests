from collections import defaultdict

from django.core.paginator import Paginator
from django.db.models import OuterRef, Prefetch, Q, Subquery

from games.integrations.igdb import format_igdb_image_url
from games.models import Game, GameScreenshot
from movies.models import Movie
from people.models import Person
from proxy.functions import get_proxy_url
from shows.models import Episode, Season, Show
from users.models import ActivityEvent, ActivityItem, User, UserFollow
from users.services.activity import group_kind
from users.services.compact_feed import SOURCES, compact_page, hide_source, serialize_rows
from users.services.reactions import get_log_reactions
from utils.constants import TMDB_BACKDROP_PATH_PREFIX
from utils.functions import get_page_size


class InvalidLogTypeError(Exception):
    pass


class LogNotFoundError(Exception):
    pass


def get_log_model(log_type):
    if log_type != 'activity':
        raise InvalidLogTypeError
    return ActivityEvent


def delete_user_log(user, log_id, log_type):
    if isinstance(log_type, str) and log_type.startswith('source_'):
        kind = log_type.removeprefix('source_')
        if kind not in SOURCES:
            raise InvalidLogTypeError
        if not hide_source(user, kind, log_id):
            raise LogNotFoundError
        return
    model = get_log_model(log_type)
    if not model.objects.filter(pk=log_id, user=user, hidden=False).update(hidden=True):
        raise LogNotFoundError


# Target model, relations used by the card, searchable fields.
NAMES = ('tmdb_name', 'tmdb_original_name', 'tmdb_name_en')
TARGETS = {
    'game': (Game, (), ('igdb_name',)),
    'movie': (Movie, (), NAMES),
    'show': (Show, (), NAMES),
    'season': (Season, ('tmdb_show',), tuple('tmdb_show__' + name for name in NAMES)),
    'episode': (Episode, ('tmdb_season__tmdb_show',), tuple('tmdb_season__tmdb_show__' + name for name in NAMES)),
    'person': (Person, (), ('name',)),
    'user': (User, (), ('username',)),
}


def serialize_target(kind, obj, request, compact):
    if kind == 'game':
        return {
            'id': obj.igdb_slug, 'name': str(obj), 'cover_url': '' if compact else obj.igdb_cover_url,
            'backdrop_url': '' if compact else format_igdb_image_url(obj.feed_screenshot, 'screenshot_big'),
            'year': obj.igdb_release_date.year if obj.igdb_release_date else None,
        }
    if kind == 'user':
        return {'id': obj.pk, 'name': obj.username, 'cover_url': ''}
    if kind == 'person':
        target = {'id': obj.pk, 'name': obj.name}
        path = obj.tmdb_profile_path
    else:
        season = obj.tmdb_season if kind == 'episode' else obj if kind == 'season' else None
        media = season.tmdb_show if season else obj
        target = {
            'id': media.tmdb_id, 'name': media.display_name, 'original_name': media.tmdb_original_name,
            'year': media.tmdb_release_date.year if media.tmdb_release_date else None,
        }
        if not compact and media.tmdb_backdrop_path:
            backdrop = media.tmdb_backdrop_path.replace(TMDB_BACKDROP_PATH_PREFIX, 'https://image.tmdb.org/t/p/w780')
            target['backdrop_url'] = get_proxy_url(request, backdrop) if request else backdrop
        path = media.tmdb_poster_path
        if season:
            target['season_number'] = season.tmdb_season_number
            path = season.tmdb_poster_path or path
        if kind == 'episode':
            target['episode_number'] = obj.tmdb_episode_number
    target['cover_url'] = '' if compact else get_proxy_url(request, path) if request else path
    return target


def load_targets(ids, request, compact):
    targets = {}
    for kind, keys in ids.items():
        model, relations, _ = TARGETS[kind]
        queryset = model.objects.all()
        if kind == 'game' and not compact:
            screenshot = GameScreenshot.objects.filter(game_id=OuterRef('pk')).exclude(image='').order_by('sort_order', 'pk')
            queryset = queryset.annotate(feed_screenshot=Subquery(screenshot.values('image')[:1]))
        if relations:
            queryset = queryset.select_related(*relations)
        if kind == 'user':
            queryset = queryset.only('id', 'username')
        for obj in queryset.filter(pk__in=keys):
            targets[kind, obj.pk] = serialize_target(kind, obj, request, compact)
    return targets


def serialize_events(events, request):
    viewer = getattr(request, 'user', None)
    compact = getattr(viewer, 'compact_feed', False)
    reactions = get_log_reactions(events, current_user=viewer)
    ids = defaultdict(set)
    for event in events:
        ids[event.target_type].update(item.target_id for item in event.items.all())
    targets = load_targets(ids, request, compact)

    results = []
    for event in events:
        items = []
        entries = list(event.items.all())
        for item in entries:
            target = targets.get((event.target_type, item.target_id))
            if target:
                items.append({'target': target, 'changes': item.changes})
        if items:
            results.append({
                'id': event.pk, 'type': 'activity', 'kind': group_kind(event.target_type, entries),
                'target_type': event.target_type,
                'created_at': event.created_at, 'updated_at': event.updated_at,
                'user': {'id': event.user_id, 'username': event.user.username, 'gender': event.user.gender},
                'items': items, 'reactions': reactions[ActivityEvent, event.pk],
            })
    return results


def friends_feed_user_ids(user):
    return UserFollow.objects.filter(
        user=user,
        is_following=True,
    ).filter(
        Q(followed_user__privacy=User.PRIVACY_ALL)
        | Q(followed_user__privacy=User.PRIVACY_FOLLOWED, followed_user_id__in=UserFollow.objects.filter(
            followed_user=user, is_following=True,
        ).values('user_id'))
    ).values('followed_user')


def _feed_events(user_query, kinds):
    events = ActivityEvent.objects.filter(user__in=user_query, hidden=False, target_type__in=kinds)
    if 'user' in kinds:
        # A followed account can be deleted, unlike PROTECT-ed media targets.
        missing_users = ActivityItem.objects.filter(event__target_type='user').exclude(
            target_id__in=User.objects.values('pk'),
        )
        events = events.exclude(pk__in=missing_users.values('event_id'))
    return events


def unread_friends_count(user):
    return _feed_events(friends_feed_user_ids(user), TARGETS).filter(
        updated_at__gt=user.friends_feed_seen_at,
    ).count()


def get_logs(user_query, page_size, page_number, search_query, filters, request=None, actions=()):
    kinds = set(filters).intersection(TARGETS)
    if 'show' in kinds:
        kinds.update(('season', 'episode'))
    if request is not None and (
        request.GET.get('feed') == 'compact'
        or (request.GET.get('feed') == 'auto' and getattr(request.user, 'compact_feed', False))
    ):
        rows, count = compact_page(user_query, kinds, search_query, actions, page_size, page_number, TARGETS)
        ids = defaultdict(set)
        for row in rows:
            ids[row['source']].add(row['object_id'])
        return serialize_rows(rows, load_targets(ids, request, compact=True)), count
    events = _feed_events(user_query, kinds)
    if search_query and kinds:
        matches = []
        for kind in kinds:
            model, _, fields = TARGETS[kind]
            search = Q()
            for field in fields:
                search |= Q(**{f'{field}__icontains': search_query})
            ids = model.objects.filter(search).values('pk')
            matches.append(events.filter(target_type=kind, items__target_id__in=ids).values('pk'))
        events = events.filter(pk__in=matches[0].union(*matches[1:], all=True))
    if actions:
        conditions = {
            'review': Q(changes__review__to__gt=''),
            'score': Q(changes__score__to__gt=0),
            'finished': Q(changes__status__to__in=['watched', 'completed']) | Q(changes__episodes__to__gt=0)
                        | Q(event__target_type='episode', changes__score__to__gte=0),
            'actor_likes': Q(changes__has_key='actor_likes'),
            'director_likes': Q(changes__has_key='director_likes'),
            'plans': Q(changes__status__to='going'),
        }
        selected = Q(pk__in=[])
        for action in actions:
            if action in conditions:
                selected |= conditions[action]
        events = events.filter(pk__in=ActivityItem.objects.filter(selected).values('event_id'))

    events = events.order_by('-updated_at', '-id').select_related('user').prefetch_related(
        Prefetch('items', queryset=ActivityItem.objects.order_by('pk')),
    )
    paginator = Paginator(events, get_page_size(page_size))
    page = paginator.get_page(page_number)
    return serialize_events(list(page.object_list), request), paginator.count


def get_user_by_id(user_id, current_user):
    try:
        user_id = int(user_id)
    except ValueError:
        raise ValueError()

    if current_user.pk == user_id:
        return current_user

    try:
        user = User.objects.get(pk=user_id)
    except User.DoesNotExist:
        raise User.DoesNotExist()

    return user
