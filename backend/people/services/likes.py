import json

from django.db import transaction
from django.http import Http404

from movies.models import Movie, MovieLog, MoviePerson, MoviePersonLike
from movies.services.catalog import get_movie_for_detail
from shows.models import Show, ShowActorLike, ShowLog, ShowPerson
from shows.services.catalog import get_show_for_detail
from users.models import ActivityItem
from users.services.activity import (
    CREDIT_HISTORY, keep_credit_history, lock_activity_user, record_activity, refresh_after_removal,
)


def set_credit_like(user, media, tmdb_id, role, person_id, liked):
    try:
        tmdb_id = int(tmdb_id)
    except (ValueError, TypeError) as error:
        raise Http404 from error

    # A filmography may include titles whose detail page has never been opened.
    # Load missing catalog data before locking the user's activity.
    target = media.objects.only('pk', 'tmdb_last_update').filter(tmdb_id=tmdb_id).first()
    if liked and (target is None or target.tmdb_last_update is None):
        model, load = {
            Movie: (MoviePerson, get_movie_for_detail),
            Show: (ShowPerson, get_show_for_detail),
        }[media]
        if target is None or not model.objects.filter(
            **{media._meta.model_name: target}, person_id=person_id, role=role,
        ).exists():
            target, _ = load(tmdb_id)
    if target is not None:
        save_credit_like(user, target, role, person_id, liked)


@transaction.atomic
def save_credit_like(user, target, role, person_id, liked):
    lock_activity_user(user)
    if isinstance(target, Movie):
        kind, log_model, like_model = 'movie', MovieLog, MoviePersonLike
        credits = MoviePerson.objects.filter(movie=target, role=role)
        lookup = {'movie': target, 'role': role}
        action = {
            MoviePerson.ROLE_ACTOR: MovieLog.ACTION_TYPE_ACTOR_LIKE,
            MoviePerson.ROLE_DIRECTOR: MovieLog.ACTION_TYPE_DIRECTOR_LIKE,
        }[role]
    elif isinstance(target, Show) and role == ShowPerson.ROLE_ACTOR:
        kind, log_model, like_model = 'show', ShowLog, ShowActorLike
        credits = ShowPerson.objects.filter(show=target, role=role)
        lookup = {'show': target}
        action = ShowLog.ACTION_TYPE_ACTOR_LIKE
    else:
        raise Http404

    lookup.update(user=user, person_id=person_id)
    like = like_model.objects.filter(**lookup).first()
    if liked == (like is not None):
        return
    if liked:
        name = credits.filter(person_id=person_id).values_list('person__name', flat=True).first()
        if name is None:
            raise Http404

    log = log_model.objects.create(
        user=user, **{kind: target}, action_type=action,
        action_result=json.dumps({'person_id': person_id, 'liked': liked}),
    )
    if liked:
        item = record_activity(kind, target.pk, [log], {f'{action}s': {str(person_id): name}})
        like_model.objects.create(**lookup, activity_item=item)
    else:
        _remove_person_from_activity(like, log)
        like.delete()


def _remove_person_from_activity(like, log):
    if like.activity_item_id is None:
        keep_credit_history(log, [log.pk])
        return
    item = ActivityItem.objects.select_for_update().select_related('event').get(pk=like.activity_item_id)
    event = item.event
    if event.hidden:
        keep_credit_history(log, [log.pk])
        return
    field = f'{log.action_type}s'
    people = item.changes[field]
    del people[str(like.person_id)]
    if not people:
        del item.changes[field]
    item.source_ids.append(log.pk)
    item.save(update_fields=('changes', 'source_ids'))

    if not item.changes:
        if event.items.exclude(pk=item.pk).exists():
            keep_credit_history(log, item.source_ids)
            item.delete()
        else:
            event.hidden = True
            event.kind = CREDIT_HISTORY
            event.save(update_fields=('hidden', 'kind'))
            return
    refresh_after_removal(event, type(log))
