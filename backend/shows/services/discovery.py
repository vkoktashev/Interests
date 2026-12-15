import tmdbsimple as tmdb

from integrations.tmdb import (
    TMDB_ENGLISH_LANGUAGE,
    TmdbIntegrationError as TmdbUnavailableError,
    apply_tmdb_payload_english_name_fallback,
    cached_tmdb_call,
)
from utils.constants import LANGUAGE


TRENDING_CACHE_TTL_SECONDS = 60 * 60 * 12


def _fetch_trending_shows(time_window, language):
    key = f'tmdb_trending_shows_{time_window}_{language}'
    return cached_tmdb_call(
        key,
        lambda: tmdb.Trending(
            media_type='tv',
            time_window=time_window,
        ).info(language=language),
        timeout=TRENDING_CACHE_TTL_SECONDS,
    )


def get_trending_shows(time_window):
    payload = _fetch_trending_shows(time_window, LANGUAGE)
    return apply_tmdb_payload_english_name_fallback(
        payload,
        'tv',
        lambda: _fetch_trending_shows(time_window, TMDB_ENGLISH_LANGUAGE),
    )
