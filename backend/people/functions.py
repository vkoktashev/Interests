from django.core.cache import cache
from django.utils import timezone
import tmdbsimple as tmdb

from integrations.tmdb import (
    TMDB_ENGLISH_LANGUAGE,
    apply_tmdb_english_name_fallback,
    cached_tmdb_call,
)
from people.models import Person
from utils.constants import LANGUAGE, TMDB_POSTER_PATH_PREFIX
from utils.functions import update_fields_if_needed

PERSON_MOVIE_CREDITS_CACHE_TIMEOUT = 60 * 60 * 24
PERSON_TV_CREDITS_CACHE_TIMEOUT = 60 * 60 * 24


def get_tmdb_person_key(tmdb_id):
    return f'person_{tmdb_id}'


def get_tmdb_person(tmdb_id):
    key = get_tmdb_person_key(tmdb_id)
    return cached_tmdb_call(
        key,
        lambda: tmdb.People(tmdb_id).info(
            language=LANGUAGE,
            append_to_response='external_ids',
        ),
    )


def _apply_credits_english_name_fallback(credits, media_type, fetch_english_credits):
    cast = credits.get('cast') or []
    crew = credits.get('crew') or []
    combined = [*cast, *crew]
    if not combined:
        return credits

    def fetch_english_items():
        english_credits = fetch_english_credits() or {}
        return [*(english_credits.get('cast') or []), *(english_credits.get('crew') or [])]

    resolved = apply_tmdb_english_name_fallback(combined, media_type, fetch_english_items)
    if resolved is combined:
        return credits
    cast_len = len(cast)
    return {**credits, 'cast': resolved[:cast_len], 'crew': resolved[cast_len:]}


def get_tmdb_person_movie_credits(tmdb_id):
    key = f'person_{tmdb_id}_movie_credits'
    movie_credits = cached_tmdb_call(
        key,
        lambda: tmdb.People(tmdb_id).movie_credits(language=LANGUAGE),
        timeout=PERSON_MOVIE_CREDITS_CACHE_TIMEOUT,
    )
    if not movie_credits:
        return {'cast': [], 'crew': []}
    return _apply_credits_english_name_fallback(
        movie_credits,
        'movie',
        lambda: cached_tmdb_call(
            f'person_{tmdb_id}_movie_credits_{TMDB_ENGLISH_LANGUAGE}',
            lambda: tmdb.People(tmdb_id).movie_credits(language=TMDB_ENGLISH_LANGUAGE),
            timeout=PERSON_MOVIE_CREDITS_CACHE_TIMEOUT,
        ),
    )


def get_tmdb_person_tv_credits(tmdb_id):
    key = f'person_{tmdb_id}_tv_credits'
    tv_credits = cached_tmdb_call(
        key,
        lambda: tmdb.People(tmdb_id).tv_credits(language=LANGUAGE),
        timeout=PERSON_TV_CREDITS_CACHE_TIMEOUT,
    )
    if not tv_credits:
        return {'cast': [], 'crew': []}
    return _apply_credits_english_name_fallback(
        tv_credits,
        'tv',
        lambda: cached_tmdb_call(
            f'person_{tmdb_id}_tv_credits_{TMDB_ENGLISH_LANGUAGE}',
            lambda: tmdb.People(tmdb_id).tv_credits(language=TMDB_ENGLISH_LANGUAGE),
            timeout=PERSON_TV_CREDITS_CACHE_TIMEOUT,
        ),
    )


def clear_tmdb_person_credits_cache(tmdb_id):
    cache.delete_many((
        f'person_{tmdb_id}_movie_credits',
        f'person_{tmdb_id}_movie_credits_{TMDB_ENGLISH_LANGUAGE}',
        f'person_{tmdb_id}_tv_credits',
        f'person_{tmdb_id}_tv_credits_{TMDB_ENGLISH_LANGUAGE}',
    ))


def get_person_new_fields(tmdb_person):
    external_ids = tmdb_person.get('external_ids') or {}
    also_known_as = tmdb_person.get('also_known_as') or []
    normalized_also_known_as = [str(item).strip() for item in also_known_as if str(item).strip()]
    return {
        'name': tmdb_person.get('name') or '',
        'imdb_id': external_ids.get('imdb_id') or '',
        'tmdb_popularity': tmdb_person.get('popularity'),
        'tmdb_also_known_as': normalized_also_known_as,
        'tmdb_birthday': tmdb_person.get('birthday') or None,
        'tmdb_deathday': tmdb_person.get('deathday') or None,
        'tmdb_biography': tmdb_person.get('biography') or '',
        'tmdb_place_of_birth': tmdb_person.get('place_of_birth') or '',
        'tmdb_profile_path': (
            TMDB_POSTER_PATH_PREFIX + tmdb_person.get('profile_path')
            if tmdb_person.get('profile_path')
            else ''
        ),
        'tmdb_last_update': timezone.now(),
    }


def update_person_details(person, tmdb_person):
    new_fields = get_person_new_fields(tmdb_person)
    update_fields_if_needed(person, new_fields)
    return person


def fetch_and_upsert_person(tmdb_id):
    tmdb_person = get_tmdb_person(tmdb_id)
    defaults = get_person_new_fields(tmdb_person)
    person, created = Person.objects.get_or_create(
        tmdb_id=tmdb_id,
        defaults=defaults,
    )
    if not created:
        update_person_details(person, tmdb_person)
    return person
