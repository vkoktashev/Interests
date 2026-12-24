from users.activity_v1 import WINDOW, candidate, event_kind, merge_changes
from users.models import ActivityEvent, ActivityItem, User


def lock_activity_user(user):
    """Serialize tracking writes before reading prior state, including the first update."""
    User.objects.select_for_update(no_key=True).only('id').get(pk=user.pk)


def record_activity(target_type, target_id, logs, changes):
    """Called inside the same transaction as the tracking write, once per changed object."""
    user_id = logs[0].user_id
    created = logs[0].created
    recent = ActivityEvent.objects.select_for_update().filter(
        user_id=user_id, target_type=target_type, created_at__gte=created - WINDOW,
    ).order_by('-updated_at', '-id').prefetch_related('items')
    event, item = candidate(
        ((row, {i.target_id: i for i in row.items.all()}) for row in recent),
        target_type, target_id, changes, created,
    )
    source_ids = [log.pk for log in logs]
    if event is None:
        event = ActivityEvent.objects.create(
            user_id=user_id, target_type=target_type, kind=event_kind(target_type, changes),
            created_at=created, updated_at=logs[-1].created,
        )
    else:
        event.updated_at = max(event.updated_at, logs[-1].created)
        if item and len(event.items.all()) == 1:
            event.kind = event_kind(target_type, {**item.changes, **changes})
        event.save(update_fields=('updated_at', 'kind'))
    if item is None:
        item = ActivityItem.objects.create(event=event, target_id=target_id, changes=changes, source_ids=source_ids)
    else:
        merge_changes(item, changes, source_ids)
        item.save(update_fields=('changes', 'source_ids'))
    return item
