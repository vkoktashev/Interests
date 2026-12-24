"""Grouping rules shared with migration 0041. Keep v1 compatible with its historical models."""
from datetime import timedelta

WINDOW = timedelta(minutes=30)
MAX_ITEMS = 30


def event_kind(target_type, changes):
    if target_type in ('user', 'person'):
        return 'follow'
    if 'episodes' in changes:
        return 'episodes'
    if changes.get('status', {}).get('to') == 'going' and len(changes) == 1:
        return 'plans'
    if target_type == 'episode' and len(changes) == 1 and changes.get('score', {}).get('to') in (0, -1):
        return 'episode_progress'
    return 'media_update'


def candidate(recent, target_type, target_id, changes, created):
    """Newest first. Never reach through a more recent transition for the same object."""
    kind = event_kind(target_type, changes)
    if kind == 'follow':
        return None, None
    batch = None
    for event, items in recent:
        if event.created_at < created - WINDOW or event.target_type != target_type:
            continue
        item = items.get(target_id)
        if item is not None:
            if event.hidden:
                break
            if 'episodes' in changes or 'episodes' in item.changes:
                if kind == event.kind == 'episodes':
                    if changes['episodes']['to'] * item.changes['episodes']['to'] < 0:
                        break
                    return event, item
                continue
            if 'status' in changes and 'status' in item.changes:
                break
            if target_type == 'episode' and 'score' in item.changes and 'score' in changes:
                if (item.changes['score']['to'] == -1) != (changes['score']['to'] == -1):
                    break
            return event, item
        if batch or event.hidden or event.kind != kind or len(items) >= MAX_ITEMS:
            continue
        if kind == 'plans':
            batch = event
        elif kind == 'episode_progress':
            first = next(iter(items.values()))
            if first.changes['score']['to'] == changes['score']['to'] and (
                first.changes['score']['season_id'] == changes['score']['season_id']
            ):
                batch = event
    return batch, None


def merge_changes(item, changes, source_ids):
    for field, change in changes.items():
        previous = item.changes.get(field)
        if previous is None:
            item.changes[field] = change
        elif field in ('actor_likes', 'director_likes'):
            previous.update(change)
        elif field == 'episodes':
            previous['to'] += change['to']
            if 'progress' in change:
                previous['progress'] = change['progress']
            if 'numbers' in change:
                previous.setdefault('numbers', []).extend(change['numbers'])
        else:
            previous['to'] = change['to']
    item.source_ids.extend(source_ids)
