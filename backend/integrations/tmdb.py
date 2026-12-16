import os

import tmdbsimple as tmdb
from requests import RequestException

from integrations.cache import cached_external_call
from integrations.exceptions import (
    ExternalIntegrationError,
    ExternalNotFoundError,
    ExternalUnavailableError,
    get_error_status_code,
)
from utils.functions import needs_english_name_fallback, resolve_display_name
TMDB_PROVIDER = 'tmdb'
TMDB_CACHE_TTL_SECONDS = 60 * 60 * 10
TMDB_REQUEST_TIMEOUT_SECONDS = 8
TMDB_ENGLISH_LANGUAGE = 'en'

tmdb.REQUESTS_TIMEOUT = TMDB_REQUEST_TIMEOUT_SECONDS


class TmdbIntegrationError(ExternalIntegrationError):
    pass


class TmdbNotFoundError(ExternalNotFoundError, TmdbIntegrationError):
    pass


class TmdbUnavailableError(ExternalUnavailableError, TmdbIntegrationError):
    pass


def call_tmdb(fetch):
    _configure_tmdb()
    try:
        return fetch()
    except TmdbIntegrationError:
        raise
    except (RequestException, ValueError) as error:
        status_code = get_error_status_code(error)
        if status_code == 404:
            raise TmdbNotFoundError(TMDB_PROVIDER, status_code=status_code) from error
        raise TmdbUnavailableError(TMDB_PROVIDER, status_code=status_code) from error


def _configure_tmdb():
    api_key = os.environ.get('TMDB_API_KEY')
    if not api_key:
        raise TmdbUnavailableError(TMDB_PROVIDER, message='TMDB_API_KEY is not configured')
    tmdb.API_KEY = api_key


def cached_tmdb_call(cache_key, fetch, timeout=TMDB_CACHE_TTL_SECONDS, cache_none=False):
    return cached_external_call(
        cache_key,
        lambda: call_tmdb(fetch),
        timeout,
        cache_none=cache_none,
    )


def _get_tmdb_media_spec(media_type):
    if media_type == 'movie':
        from movies.models import Movie
        return 'title', 'original_title', Movie
    if media_type == 'tv':
        from shows.models import Show
        return 'name', 'original_name', Show
    raise ValueError(f'Unsupported TMDB media type: {media_type}')


def apply_tmdb_english_name_fallback(items, media_type, fetch_english_items=None):
    if not items:
        return items

    name_key, original_name_key, model = _get_tmdb_media_spec(media_type)
    candidate_ids = {
        item.get('id')
        for item in items
        if item.get('id') is not None
        and needs_english_name_fallback(
            item.get(name_key) or '',
            item.get(original_name_key) or '',
            item.get('original_language') or '',
        )
    }
    if not candidate_ids:
        return items

    english_names_by_id = dict(
        model.objects.filter(tmdb_id__in=candidate_ids)
        .exclude(tmdb_name_en='')
        .values_list('tmdb_id', 'tmdb_name_en')
    )
    unresolved_ids = candidate_ids - set(english_names_by_id)
    if unresolved_ids and fetch_english_items is not None:
        try:
            english_items = fetch_english_items() or ()
        except TmdbIntegrationError:
            english_items = ()
        for english_item in english_items:
            tmdb_id = english_item.get('id')
            english_name = english_item.get(name_key) or ''
            if tmdb_id in unresolved_ids and english_name:
                english_names_by_id[tmdb_id] = english_name

    if not english_names_by_id:
        return items

    # Copy updated dicts instead of mutating items that may live in an in-memory cache.
    resolved = []
    changed = False
    for item in items:
        tmdb_id = item.get('id')
        english_name = english_names_by_id.get(tmdb_id)
        if not english_name:
            resolved.append(item)
            continue
        display_name = resolve_display_name(
            item.get(name_key) or '',
            item.get(original_name_key) or '',
            english_name,
            item.get('original_language') or '',
        )
        if display_name and display_name != item.get(name_key):
            resolved.append({**item, name_key: display_name})
            changed = True
        else:
            resolved.append(item)
    return resolved if changed else items


def apply_tmdb_payload_english_name_fallback(payload, media_type, fetch_english_payload=None):
    if not payload or not payload.get('results'):
        return payload

    results = payload['results']
    resolved_results = apply_tmdb_english_name_fallback(
        results,
        media_type,
        (lambda: (fetch_english_payload() or {}).get('results') or ())
        if fetch_english_payload is not None
        else None,
    )
    if resolved_results is results:
        return payload
    return {**payload, 'results': resolved_results}
