import tmdbsimple as tmdb

from integrations.tmdb import (
    TMDB_ENGLISH_LANGUAGE,
    TmdbIntegrationError as TmdbUnavailableError,
    apply_tmdb_payload_english_name_fallback,
    cached_tmdb_call,
)
from utils.constants import LANGUAGE


TRENDING_CACHE_TTL_SECONDS = 60 * 60 * 12


def search_tmdb_movies(query, page):
    key = f'tmdb_movie_search_{query.replace(" ", "_")}_page_{page}'
    return cached_tmdb_call(
        key,
        lambda: tmdb.Search().movie(query=query, page=page, language=LANGUAGE),
    )


def _fetch_trending_movies(time_window, language):
    key = f'tmdb_trending_movies_{time_window}_{language}'
    return cached_tmdb_call(
        key,
        lambda: tmdb.Trending(
            media_type='movie',
            time_window=time_window,
        ).info(language=language),
        timeout=TRENDING_CACHE_TTL_SECONDS,
    )


def get_trending_movies(time_window):
    payload = _fetch_trending_movies(time_window, LANGUAGE)
    return apply_tmdb_payload_english_name_fallback(
        payload,
        'movie',
        lambda: _fetch_trending_movies(time_window, TMDB_ENGLISH_LANGUAGE),
    )
