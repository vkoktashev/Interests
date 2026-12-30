from django.db.models import Case, F, JSONField, Q, When, Window
from django.db.models.functions import Cast, RowNumber

from movies.models import MovieLog
from shows.models import ShowLog
from users.activity_v1 import WINDOW, candidate, event_kind, merge_changes
from users.models import ActivityEvent, ActivityItem, User


CREDIT_HISTORY = 'credit_history'
LIKES = (MovieLog.ACTION_TYPE_ACTOR_LIKE, MovieLog.ACTION_TYPE_DIRECTOR_LIKE)


def visible_activity_events(user, start, end):
    """Count each grouped card by its latest action, as in the feed."""
    return ActivityEvent.objects.filter(user=user, hidden=False, updated_at__gte=start, updated_at__lt=end)


def with_active_likes(rows, user_id):
    # Rank before checking visibility so an unlike or a hidden re-like cannot revive an earlier like.
    target = 'show_id' if rows.model is ShowLog else 'movie_id'
    latest = rows.model.objects.filter(user_id=user_id, action_type__in=LIKES).annotate(
        payload=Cast('action_result', JSONField()),
        position=Window(RowNumber(), partition_by=[
            F(target), F('action_type'), F('payload__person_id'),
        ], order_by=[F('created').desc(), F('pk').desc()]),
    ).filter(position=1).order_by().values('pk')
    return rows.alias(credit=Case(
        When(action_type__in=LIKES, then=Cast('action_result', JSONField())),
    )).filter(~Q(action_type__in=LIKES) | Q(pk__in=latest, credit__liked=True))


def group_kind(target_type, items):
    if len(items) == 1:
        return event_kind(target_type, items[0].changes)
    if all(item.changes.get('status', {}).get('to') == 'going' for item in items):
        return 'plans'
    if target_type == 'episode':
        scores = [item.changes.get('score', {}) for item in items]
        first = scores[0]
        if first.get('to') in (0, -1) and first.get('season_id') is not None and all(
            score.get('to') == first['to'] and score.get('season_id') == first['season_id'] for score in scores
        ):
            return 'episode_progress'
    return 'media_update'


def grouping_candidates(events):
    for event in events:
        items = list(event.items.all())
        if not event.hidden and len(items) > 1:
            event.kind = group_kind(event.target_type, items)
        yield event, {item.target_id: item for item in items}


def detach_empty_item(item, log):
    # A hidden target stops later writes from merging into a previous status transition.
    event = item.event
    fields = ['changes', 'source_ids']
    if event.items.exclude(pk=item.pk).exists():
        item.event = ActivityEvent.objects.create(
            user_id=event.user_id, target_type=event.target_type, kind=event.kind,
            created_at=log.created, updated_at=log.created, hidden=True,
        )
        fields.append('event')
    if item.source_ids:
        keep_credit_history(log, item.source_ids)
        item.source_ids = []
    item.save(update_fields=fields)


def refresh_after_removal(event, log_model):
    remaining = list(event.items.exclude(changes={}))
    if not remaining:
        event.hidden = True
    else:
        event.kind = group_kind(event.target_type, remaining)
        ids = [pk for item in remaining for pk in item.source_ids]
        sources = log_model.objects.filter(pk__in=ids, user_id=event.user_id)
        if event.target_type in ('movie', 'show'):
            sources = with_active_likes(sources, event.user_id)
        latest = sources.order_by('-created', '-pk').values_list('created', flat=True).first()
        if latest:
            event.updated_at = latest
    event.save(update_fields=['hidden', 'kind', 'updated_at'])


def keep_credit_history(log, source_ids):
    """Keep compact-only rows outside the set of cards eligible for grouping."""
    kind = 'show' if isinstance(log, ShowLog) else 'movie'
    event = ActivityEvent.objects.create(
        user_id=log.user_id, target_type=kind, kind=CREDIT_HISTORY,
        created_at=log.created, updated_at=log.created, hidden=True,
    )
    ActivityItem.objects.create(event=event, target_id=getattr(log, kind + '_id'), changes={}, source_ids=source_ids)


def lock_activity_user(user):
    """Serialize tracking writes before reading prior state, including the first update."""
    User.objects.select_for_update(no_key=True).only('id').get(pk=user.pk)


def record_activity(target_type, target_id, logs, changes):
    """Called inside the same transaction as the tracking write, once per changed object."""
    user_id = logs[0].user_id
    created = logs[0].created
    recent = ActivityEvent.objects.select_for_update().filter(
        user_id=user_id, target_type=target_type, created_at__gte=created - WINDOW,
    ).exclude(kind=CREDIT_HISTORY).order_by('-updated_at', '-id').prefetch_related('items')
    event, item = candidate(grouping_candidates(recent), target_type, target_id, changes, created)
    source_ids = [log.pk for log in logs]
    if event is None:
        event = ActivityEvent.objects.create(
            user_id=user_id, target_type=target_type, kind=event_kind(target_type, changes),
            created_at=created, updated_at=logs[-1].created,
        )
    else:
        event.updated_at = max(event.updated_at, logs[-1].created)
        if item:
            merge_changes(item, changes, source_ids)
            event.kind = group_kind(target_type, list(event.items.all()))
        event.save(update_fields=('updated_at', 'kind'))
    if item is None:
        item = ActivityItem.objects.create(event=event, target_id=target_id, changes=changes, source_ids=source_ids)
    else:
        item.save(update_fields=('changes', 'source_ids'))
    return item
