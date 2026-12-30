import json

from django.core.paginator import Paginator
from django.db import transaction
from django.db.models import BigIntegerField, F, Func, Q, Value
from django.db.models.functions import Cast

from games.models import GameLog, UserGame
from movies.models import MovieLog, MoviePersonLike, UserMovie
from people.models import Person, PersonLog
from shows.models import EpisodeLog, SeasonLog, ShowActorLike, ShowLog, UserShow
from users.activity_v1 import event_kind
from users.models import ActivityItem, UserLog
from users.services.activity import (
    CREDIT_HISTORY, LIKES, detach_empty_item, lock_activity_user, refresh_after_removal, with_active_likes,
)
from utils.functions import get_page_size


SOURCES = {
    'game': GameLog, 'movie': MovieLog, 'show': ShowLog, 'season': SeasonLog,
    'episode': EpisodeLog, 'user': UserLog, 'person': PersonLog,
}
STATUSES = {label: code for model in (UserMovie, UserShow, UserGame) for code, label in model.STATUS_CHOICES}
STATUSES['Прошёл'] = 'completed'


def target_field(kind):
    return 'followed_user' if kind == 'user' else kind


def action_value(field, value):
    if field == 'status':
        return STATUSES.get(value, value)
    if field in ('score', 'episodes'):
        return int(value)
    if field == 'spent_time':
        return float(value)
    if field in ('is_following', 'is_tracking'):
        return value == 'True'
    return value


def action_filter(kind, actions):
    finished = Q(action_type='status', action_result__in=('Посмотрел', 'Прошел', 'Прошёл', 'watched', 'completed'))
    if kind == 'episode':
        finished |= Q(action_type='score') & ~Q(action_result='-1')
    elif kind == 'show':
        finished |= Q(action_type='episodes', action_result__regex=r'^[1-9]')
    filters = {
        'review': Q(action_type='review') & ~Q(action_result=''),
        'score': Q(action_type='score', action_result__regex=r'^[1-9]'),
        'finished': finished,
        'plans': Q(action_type='status', action_result__in=('Буду играть', 'Буду смотреть', 'going')),
        'actor_likes': Q(action_type='actor_like'),
        'director_likes': Q(action_type='director_like'),
    }
    result = Q()
    for name in actions:
        if name in filters:
            result |= filters[name]
    return result


def timeline_items(kind, users):
    items = ActivityItem.objects.filter(event__user__in=users, event__target_type=kind)
    if kind in ('movie', 'show'):
        return items.filter(Q(event__hidden=False) | Q(event__kind=CREDIT_HISTORY))
    return items.filter(event__hidden=False)


def source_rows(kind, users, search, actions, search_fields):
    target = target_field(kind)
    items = timeline_items(kind, users)
    ids = items.annotate(source=Cast(
        Func('source_ids', function='jsonb_array_elements_text'), BigIntegerField(),
    )).values('source')
    rows = SOURCES[kind].objects.filter(user__in=users, pk__in=ids)
    if search:
        condition = Q()
        for field in search_fields:
            condition |= Q(**{f'{target}__{field}__icontains': search})
        rows = rows.filter(condition)
    return rows.filter(action_filter(kind, actions)).order_by().values(
        'id', 'created', 'action_type', 'action_result', 'user_id', 'user__username', 'user__gender',
        source=Value(kind), object_id=F(target + '_id'),
    )


def compact_page(users, kinds, search, actions, page_size, page_number, targets):
    queries = [source_rows(kind, users, search, actions, targets[kind][2]) for kind in sorted(kinds)]
    if not queries:
        return [], 0
    rows = queries[0].union(*queries[1:], all=True) if len(queries) > 1 else queries[0]
    paginator = Paginator(rows.order_by('-created', 'source', '-id'), get_page_size(page_size))
    return list(paginator.get_page(page_number)), paginator.count


def serialize_rows(rows, targets):
    credits = {
        (row['source'], row['id']): json.loads(row['action_result'])
        for row in rows if row['action_type'] in LIKES
    }
    names = dict(Person.objects.filter(pk__in=[entry['person_id'] for entry in credits.values()]).values_list('pk', 'name'))
    results = []
    for row in rows:
        kind, field = row['source'], row['action_type']
        target = targets.get((kind, row['object_id']))
        if not target:
            continue
        if field in LIKES:
            credit = credits[kind, row['id']]
            person_id = credit['person_id']
            changes = {
                field + 's': {str(person_id): names.get(person_id, 'Неизвестно')},
                'liked': credit['liked'],
            }
        else:
            changes = {field: {'to': action_value(field, row['action_result'])}}
        results.append({
            'id': row['id'], 'type': 'source_' + kind, 'kind': event_kind(kind, changes), 'target_type': kind,
            'created_at': row['created'], 'updated_at': row['created'],
            'user': {'id': row['user_id'], 'username': row['user__username'], 'gender': row['user__gender']},
            'items': [{'target': target, 'changes': changes}], 'reactions': [],
        })
    return results


def remove_credit_change(item, log):
    credit = json.loads(log.action_result)
    person_id = str(credit['person_id'])
    key = log.action_type + 's'
    people = item.changes.get(key, {})
    if not credit['liked'] or person_id not in people:
        return False
    # Removing a past like must not remove a later like for the same credit.
    if not with_active_likes(type(log).objects.filter(pk=log.pk), log.user_id).exists():
        return False
    if isinstance(log, ShowLog):
        likes = ShowActorLike.objects.filter(activity_item=item, person_id=person_id)
    else:
        likes = MoviePersonLike.objects.filter(
            activity_item=item, person_id=person_id, role=log.action_type.removesuffix('_like'),
        )
    likes.update(activity_item=None)
    del people[person_id]
    if not people:
        del item.changes[key]
    return True


def remove_change(item, log, same):
    field = log.action_type
    if len(same) == 1:
        item.changes.pop(field, None)
    elif field == 'episodes':
        change = item.changes[field]
        change['to'] -= int(log.action_result)
        offset = sum(abs(int(row.action_result)) for row in same[:same.index(log)])
        if 'numbers' in change:
            if len(change['numbers']) == sum(abs(int(row.action_result)) for row in same):
                del change['numbers'][offset:offset + abs(int(log.action_result))]
            else:
                del change['numbers']
        change.pop('progress', None)
    elif same[-1].pk == log.pk:
        change = item.changes[field]
        change['to'] = action_value(field, same[-2].action_result)
        change.pop('progress', None)


@transaction.atomic
def hide_source(user, kind, source_id):
    lock_activity_user(user)
    model = SOURCES[kind]
    log = model.objects.filter(user=user, pk=source_id).first()
    if not log:
        return False
    item = timeline_items(kind, [user]).select_for_update().select_related('event').filter(
        target_id=getattr(log, target_field(kind) + '_id'), source_ids__contains=[log.pk],
    ).first()
    if not item:
        return False
    event = item.event
    if log.action_type in LIKES:
        item.source_ids.remove(log.pk)
        if not remove_credit_change(item, log):
            item.save(update_fields=['source_ids'])
            return True
    else:
        same = list(model.objects.filter(
            pk__in=item.source_ids, user=user, action_type=log.action_type,
        ).order_by('created', 'pk'))
        remove_change(item, log, same)
        item.source_ids.remove(log.pk)
    if item.changes:
        item.save(update_fields=['changes', 'source_ids'])
    else:
        detach_empty_item(item, log)
    refresh_after_removal(event, model)
    return True
