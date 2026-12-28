import json

from django.db import transaction
from django.http import Http404
from django.utils import timezone

from movies.models import Movie, MovieLog, MoviePerson, MoviePersonLike, UserMovie
from movies.serializers import UserMovieWriteSerializer
from movies.services.catalog import get_movie_for_detail
from users.models import ActivityItem
from users.services.activity import (
    CREDIT_HISTORY, keep_credit_history, lock_activity_user, record_activity, refresh_after_removal,
)
from utils.tracking_logs import capture_tracking_state, create_tracking_logs


class MovieNotFoundError(Exception):
    pass


@transaction.atomic
def update_user_movie(user, tmdb_id, data):
    try:
        movie = Movie.objects.get(tmdb_id=tmdb_id)
    except Movie.DoesNotExist as error:
        raise MovieNotFoundError from error

    serializer_data = data.copy()
    serializer_data.update({'user': user.pk, 'movie': movie.pk})
    lock_activity_user(user)
    user_movie = UserMovie.objects.filter(user=user, movie=movie).first()
    previous_state = capture_tracking_state(user_movie, MovieLog)
    serializer = UserMovieWriteSerializer(user_movie, data=serializer_data) \
        if user_movie is not None else UserMovieWriteSerializer(data=serializer_data)
    serializer.is_valid(raise_exception=True)
    user_movie = serializer.save(updated_at=timezone.now())
    create_tracking_logs(user_movie, previous_state, MovieLog, 'movie')
    return serializer.data


def set_person_like(user, tmdb_id, role, person_id, liked):
    try:
        tmdb_id = int(tmdb_id)
    except (ValueError, TypeError) as error:
        raise Http404 from error

    # A filmography can include films whose detail page has never been opened.
    # Load missing catalog data before locking the user's activity.
    movie = Movie.objects.only('pk', 'tmdb_last_update').filter(tmdb_id=tmdb_id).first()
    if liked and (movie is None or (
        movie.tmdb_last_update is None
        and not MoviePerson.objects.filter(movie=movie, person_id=person_id, role=role).exists()
    )):
        movie, _ = get_movie_for_detail(tmdb_id)
    if movie is None:
        return
    _save_person_like(user, movie, role, person_id, liked)


@transaction.atomic
def _save_person_like(user, movie, role, person_id, liked):
    lock_activity_user(user)
    like = MoviePersonLike.objects.filter(user=user, movie=movie, person_id=person_id, role=role).first()
    if liked == (like is not None):
        return

    if liked:
        credit = MoviePerson.objects.select_related('person').filter(
            movie=movie, person_id=person_id, role=role,
        ).first()
        if credit is None:
            raise Http404

    action = {
        MoviePerson.ROLE_ACTOR: MovieLog.ACTION_TYPE_ACTOR_LIKE,
        MoviePerson.ROLE_DIRECTOR: MovieLog.ACTION_TYPE_DIRECTOR_LIKE,
    }[role]
    log = MovieLog.objects.create(
        user=user, movie=movie, action_type=action,
        action_result=json.dumps({'person_id': person_id, 'liked': liked}),
    )
    if liked:
        item = record_activity('movie', movie.pk, [log], {
            f'{action}s': {str(person_id): credit.person.name},
        })
        MoviePersonLike.objects.create(user=user, movie=movie, person_id=person_id, role=role, activity_item=item)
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
    refresh_after_removal(event, MovieLog)
