import json
import os
import re
import time
from calendar import monthrange
from decimal import Decimal
from datetime import date, datetime
from difflib import SequenceMatcher
from typing import Any, Optional
from urllib.parse import urlparse

from django.utils import timezone

from games.functions import format_game_release_date
from games.models import (
    Game,
    GameBeatTime,
    GameDeveloper,
    GameGenre,
    GamePublisher,
    GameScreenshot,
    GameStore,
    GameVideo,
    Genre,
    Store,
)
from integrations import ExternalIntegrationError, ExternalUnavailableError
from integrations.http import external_request
from people.models import Developer
from utils.functions import objects_to_str, update_fields_if_needed_async
from videos.models import Video

TWITCH_TOKEN_URL = 'https://id.twitch.tv/oauth2/token'
IGDB_API_URL = 'https://api.igdb.com/v4/'
IGDB_API_TIMEOUT = 8
IGDB_VISITS_POPULARITY_TYPE = 1
IGDB_GAME_TYPE_IDS = frozenset(range(15))
IGDB_LEGACY_GAME_STATUSES = {
    0: 'Released',
    2: 'Alpha',
    3: 'Beta',
    4: 'Early Access',
    5: 'Offline',
    6: 'Cancelled',
    7: 'Rumored',
    8: 'Delisted',
}

_token_cache: dict[str, Any] = {
    'access_token': None,
    'expires_at': 0.0,
}

# Slugs are aligned with frontend GameStoresEnum.
IGDB_STORE_BY_CATEGORY = {
    10: {'id': 10, 'slug': 'apple-appstore', 'name': 'App Store'},
    11: {'id': 11, 'slug': 'apple-appstore', 'name': 'App Store'},
    12: {'id': 12, 'slug': 'google-play', 'name': 'Google Play'},
    13: {'id': 13, 'slug': 'steam', 'name': 'Steam'},
    15: {'id': 15, 'slug': 'itch', 'name': 'itch.io'},
    16: {'id': 16, 'slug': 'epic-games', 'name': 'Epic Games'},
    17: {'id': 17, 'slug': 'gog', 'name': 'GOG'},
}

IGDB_STORE_BY_HOST = (
    ('store.steampowered.com', {'id': 13, 'slug': 'steam', 'name': 'Steam'}),
    ('epicgames.com', {'id': 16, 'slug': 'epic-games', 'name': 'Epic Games'}),
    ('gog.com', {'id': 17, 'slug': 'gog', 'name': 'GOG'}),
    ('store.playstation.com', {'id': 101, 'slug': 'playstation-store', 'name': 'PlayStation Store'}),
    ('playstation.com', {'id': 101, 'slug': 'playstation-store', 'name': 'PlayStation Store'}),
    ('xbox.com', {'id': 102, 'slug': 'xbox-store', 'name': 'Xbox Store'}),
    ('nintendo.com', {'id': 103, 'slug': 'nintendo', 'name': 'Nintendo eShop'}),
    ('apps.apple.com', {'id': 10, 'slug': 'apple-appstore', 'name': 'App Store'}),
    ('play.google.com', {'id': 12, 'slug': 'google-play', 'name': 'Google Play'}),
    ('itch.io', {'id': 15, 'slug': 'itch', 'name': 'itch.io'}),
)

IGDB_RELEASE_DATE_FIELDS = (
    'release_dates.category,release_dates.date,release_dates.date_format,release_dates.human,'
    'release_dates.y,release_dates.m,release_dates.d,release_dates.release_region'
)

IGDB_AGE_RATING_FIELDS = 'age_ratings.organization,age_ratings.rating_category.rating'
IGDB_PEGI_ORGANIZATION_ID = 2

IGDB_RUSSIAN_MONTHS = {
    1: 'январь',
    2: 'февраль',
    3: 'март',
    4: 'апрель',
    5: 'май',
    6: 'июнь',
    7: 'июль',
    8: 'август',
    9: 'сентябрь',
    10: 'октябрь',
    11: 'ноябрь',
    12: 'декабрь',
}

IGDB_RELEASE_DATE_FORMAT_PRECISION = {
    Game.IGDB_RELEASE_DATE_FORMAT_EXACT: 0,
    Game.IGDB_RELEASE_DATE_FORMAT_MONTH: 1,
    Game.IGDB_RELEASE_DATE_FORMAT_Q1: 2,
    Game.IGDB_RELEASE_DATE_FORMAT_Q2: 2,
    Game.IGDB_RELEASE_DATE_FORMAT_Q3: 2,
    Game.IGDB_RELEASE_DATE_FORMAT_Q4: 2,
    Game.IGDB_RELEASE_DATE_FORMAT_YEAR: 3,
    Game.IGDB_RELEASE_DATE_FORMAT_TBD: 4,
}

IGDB_RELEASE_DATE_FORMAT_QUARTERS = {
    Game.IGDB_RELEASE_DATE_FORMAT_Q1: 'Q1',
    Game.IGDB_RELEASE_DATE_FORMAT_Q2: 'Q2',
    Game.IGDB_RELEASE_DATE_FORMAT_Q3: 'Q3',
    Game.IGDB_RELEASE_DATE_FORMAT_Q4: 'Q4',
}

IGDB_RELEASE_DATE_FORMAT_QUARTER_END_MONTHS = {
    Game.IGDB_RELEASE_DATE_FORMAT_Q1: 3,
    Game.IGDB_RELEASE_DATE_FORMAT_Q2: 6,
    Game.IGDB_RELEASE_DATE_FORMAT_Q3: 9,
    Game.IGDB_RELEASE_DATE_FORMAT_Q4: 12,
}


def _normalize(value: str | None) -> str:
    if not value:
        return ''
    return ''.join(ch.lower() for ch in value if ch.isalnum() or ch.isspace()).strip()


def _get_env(name: str, fallback: str | None = None) -> str | None:
    value = os.environ.get(name)
    if value:
        return value
    if fallback:
        return os.environ.get(fallback)
    return None


def get_igdb_access_token() -> str:
    now = time.time()
    cached = _token_cache.get('access_token')
    expires_at = float(_token_cache.get('expires_at') or 0)
    if cached and now < expires_at - 60:
        return cached

    client_id = _get_env('IGDB_CLIENT_ID', 'TWITCH_CLIENT_ID')
    client_secret = _get_env('IGDB_CLIENT_SECRET', 'TWITCH_CLIENT_SECRET')
    if not client_id or not client_secret:
        raise RuntimeError('IGDB credentials are missing: set IGDB_CLIENT_ID and IGDB_CLIENT_SECRET in .env')

    response = external_request(
        'igdb',
        'POST',
        TWITCH_TOKEN_URL,
        params={
            'client_id': client_id,
            'client_secret': client_secret,
            'grant_type': 'client_credentials',
        },
        timeout=IGDB_API_TIMEOUT,
    )
    payload = response.json()
    access_token = payload.get('access_token')
    expires_in = int(payload.get('expires_in') or 0)
    if not access_token:
        raise RuntimeError('Unable to obtain IGDB access token')

    _token_cache['access_token'] = access_token
    _token_cache['expires_at'] = now + expires_in
    return access_token


class IgdbClient:
    def __init__(self, client_id: str, access_token: str) -> None:
        self.client_id = client_id
        self.access_token = access_token

    def api_request(self, endpoint: str, query: str) -> bytes:
        response = external_request(
            'igdb',
            'POST',
            f'{IGDB_API_URL}{endpoint}',
            headers={
                'Client-ID': self.client_id,
                'Authorization': f'Bearer {self.access_token}',
            },
            data=query,
            timeout=IGDB_API_TIMEOUT,
        )
        return response.content


def get_igdb_wrapper() -> IgdbClient:
    client_id = _get_env('IGDB_CLIENT_ID', 'TWITCH_CLIENT_ID')
    if not client_id:
        raise RuntimeError('IGDB client id is missing: set IGDB_CLIENT_ID in .env')
    access_token = get_igdb_access_token()
    return IgdbClient(client_id, access_token)


def _request_igdb(endpoint, body):
    try:
        raw = get_igdb_wrapper().api_request(endpoint, body)
        return json.loads(raw.decode('utf-8')) if raw else []
    except ExternalIntegrationError:
        raise
    except Exception as error:
        raise ExternalUnavailableError('igdb') from error


def _build_igdb_game_filters(
    game_types: list[int] | None,
    platform_ids: list[int] | None,
) -> str:
    conditions = []
    if game_types:
        values = ','.join(str(game_type) for game_type in sorted(set(game_types)))
        conditions.append(f'game_type = ({values})')
    if platform_ids:
        values = ','.join(str(platform_id) for platform_id in sorted(set(platform_ids)))
        conditions.append(f'platforms = ({values})')

    return f'where {" & ".join(conditions)}; ' if conditions else ''


def _get_igdb_game_type(game: dict[str, Any]) -> int | None:
    game_type = game.get('game_type')
    if game_type is None:
        game_type = game.get('category')
    if isinstance(game_type, dict):
        game_type = game_type.get('id')
    if isinstance(game_type, int):
        return game_type
    try:
        return int(game_type)
    except (TypeError, ValueError):
        return None


def _get_igdb_game_status(game: dict[str, Any]) -> str:
    game_status = game.get('game_status')
    if isinstance(game_status, dict):
        status = game_status.get('status')
        if status:
            return str(status)
    elif isinstance(game_status, str):
        return game_status

    legacy_status = game.get('status')
    try:
        return IGDB_LEGACY_GAME_STATUSES.get(int(legacy_status), '')
    except (TypeError, ValueError):
        return ''


def _get_igdb_platform_ids(game: dict[str, Any]) -> set[int]:
    platform_ids = set()
    for platform in game.get('platforms') or []:
        value = platform.get('id') if isinstance(platform, dict) else platform
        try:
            platform_ids.add(int(value))
        except (TypeError, ValueError):
            continue
    return platform_ids


def query_igdb_platforms() -> list[dict[str, Any]]:
    body = 'fields id,name,abbreviation,slug; sort name asc; limit 500;'
    platforms = _request_igdb('platforms', body)
    return [
        {
            'id': platform['id'],
            'name': platform['name'],
            'abbreviation': platform.get('abbreviation') or '',
            'slug': platform.get('slug') or '',
        }
        for platform in platforms
        if isinstance(platform.get('id'), int) and platform.get('name')
    ]


def query_igdb_games(
    query: str,
    limit: int = 20,
    game_types: list[int] | None = None,
    platform_ids: list[int] | None = None,
) -> list[dict[str, Any]]:
    safe_query = (query or '').replace('"', '\\"')
    game_filters = _build_igdb_game_filters(game_types, platform_ids)
    body = (
        f'search "{safe_query}"; '
        f'fields id,name,slug,category,game_type,game_status.status,status,first_release_date,'
        f'aggregated_rating,total_rating,'
        f'{IGDB_RELEASE_DATE_FIELDS},rating_count,cover.url,url,platforms.id,platforms.name; '
        f'{game_filters}'
        f'limit {max(1, min(limit, 50))};'
    )
    return _request_igdb('games', body)


def format_igdb_image_url(url: str | None, size: str) -> str:
    if not url:
        return ''
    result = url.strip()
    if result.startswith('//'):
        result = f'https:{result}'
    return re.sub(r'/t_[^/]+/', f'/t_{size}/', result, count=1)


def _format_igdb_cover_url(url: str | None) -> str:
    return format_igdb_image_url(url, 'cover_big')


def _format_igdb_image_url(url: str | None) -> str:
    return format_igdb_image_url(url, '1080p')


def _format_igdb_release_date(value: Any) -> str | None:
    if not isinstance(value, int):
        return None
    try:
        return datetime.utcfromtimestamp(value).strftime('%Y-%m-%d')
    except (OSError, OverflowError, ValueError):
        return None


def _parse_igdb_release_date(value: Any):
    if not isinstance(value, int):
        return None
    try:
        return datetime.utcfromtimestamp(value).date()
    except (OSError, OverflowError, ValueError):
        return None


def _get_igdb_release_date_format(release_date: dict[str, Any] | None) -> int | None:
    if not isinstance(release_date, dict):
        return None

    value = release_date.get('date_format')
    if value is None:
        value = release_date.get('category')
    if isinstance(value, dict):
        value = value.get('id') or value.get('value')
    if isinstance(value, int):
        return value
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _get_igdb_release_date_year(release_date: dict[str, Any] | None, release_date_value) -> int | None:
    if isinstance(release_date, dict):
        value = release_date.get('y')
        if isinstance(value, int):
            return value
        try:
            return int(value)
        except (TypeError, ValueError):
            pass
    return release_date_value.year if release_date_value else None


def _get_igdb_release_date_month(release_date: dict[str, Any] | None, release_date_value) -> int | None:
    if isinstance(release_date, dict):
        value = release_date.get('m')
        if isinstance(value, int):
            return value
        try:
            return int(value)
        except (TypeError, ValueError):
            pass
    return release_date_value.month if release_date_value else None


def _get_igdb_release_date_precision(release_date: dict[str, Any]) -> int:
    date_format = _get_igdb_release_date_format(release_date)
    return IGDB_RELEASE_DATE_FORMAT_PRECISION.get(date_format, 5)


def _get_igdb_release_date_region_priority(release_date: dict[str, Any]) -> int:
    return 0 if release_date.get('release_region') == 8 else 1


def _get_igdb_release_date_timestamp(release_date: dict[str, Any]) -> int | None:
    value = release_date.get('date')
    return value if isinstance(value, int) else None


def _select_igdb_release_date(igdb_game: dict[str, Any]) -> dict[str, Any] | None:
    release_dates = [
        item
        for item in (igdb_game.get('release_dates') or [])
        if isinstance(item, dict)
    ]
    if not release_dates:
        return None

    first_release_date = _parse_igdb_release_date(igdb_game.get('first_release_date'))
    if first_release_date:
        matching_release_dates = [
            item
            for item in release_dates
            if _parse_igdb_release_date(_get_igdb_release_date_timestamp(item)) == first_release_date
        ]
        if matching_release_dates:
            return sorted(
                matching_release_dates,
                key=lambda item: (
                    _get_igdb_release_date_precision(item),
                    _get_igdb_release_date_region_priority(item),
                    item.get('id') or 0,
                ),
            )[0]

    dated_release_dates = [
        item
        for item in release_dates
        if _get_igdb_release_date_timestamp(item) is not None
    ]
    if dated_release_dates:
        return sorted(
            dated_release_dates,
            key=lambda item: (
                _get_igdb_release_date_timestamp(item),
                _get_igdb_release_date_precision(item),
                _get_igdb_release_date_region_priority(item),
            ),
        )[0]

    for release_date in release_dates:
        if _get_igdb_release_date_format(release_date) == Game.IGDB_RELEASE_DATE_FORMAT_TBD:
            return release_date
    return release_dates[0]


def _format_igdb_release_date_display(
    release_date: dict[str, Any] | None,
    release_date_value,
    date_format: int | None,
) -> str:
    if date_format == Game.IGDB_RELEASE_DATE_FORMAT_TBD:
        return 'TBD'

    release_year = _get_igdb_release_date_year(release_date, release_date_value)
    release_month = _get_igdb_release_date_month(release_date, release_date_value)

    if date_format == Game.IGDB_RELEASE_DATE_FORMAT_EXACT:
        return format_game_release_date(release_date_value) or ''
    if date_format == Game.IGDB_RELEASE_DATE_FORMAT_MONTH:
        month_name = IGDB_RUSSIAN_MONTHS.get(release_month)
        return f'{month_name} {release_year}' if month_name and release_year else ''
    if date_format == Game.IGDB_RELEASE_DATE_FORMAT_YEAR:
        return str(release_year) if release_year else ''
    if date_format in IGDB_RELEASE_DATE_FORMAT_QUARTERS:
        quarter = IGDB_RELEASE_DATE_FORMAT_QUARTERS[date_format]
        return f'{quarter} {release_year}' if release_year else ''

    if isinstance(release_date, dict):
        human = release_date.get('human')
        if human:
            return str(human)
    return format_game_release_date(release_date_value) or ''


def _normalize_igdb_release_date_value(
    release_date: dict[str, Any] | None,
    release_date_value,
    date_format: int | None,
):
    release_year = _get_igdb_release_date_year(release_date, release_date_value)
    if not release_year:
        return release_date_value

    if date_format == Game.IGDB_RELEASE_DATE_FORMAT_MONTH:
        release_month = _get_igdb_release_date_month(release_date, release_date_value)
        if not release_month:
            return release_date_value
        try:
            return date(release_year, release_month, monthrange(release_year, release_month)[1])
        except ValueError:
            return release_date_value

    if date_format == Game.IGDB_RELEASE_DATE_FORMAT_YEAR:
        return date(release_year, 12, 31)

    quarter_end_month = IGDB_RELEASE_DATE_FORMAT_QUARTER_END_MONTHS.get(date_format)
    if quarter_end_month:
        return date(release_year, quarter_end_month, monthrange(release_year, quarter_end_month)[1])

    return release_date_value


def _get_igdb_release_info(igdb_game: dict[str, Any]) -> dict[str, Any]:
    release_date = _select_igdb_release_date(igdb_game)
    date_format = _get_igdb_release_date_format(release_date)
    release_timestamp = _get_igdb_release_date_timestamp(release_date) if release_date else None
    if release_timestamp is None:
        release_timestamp = igdb_game.get('first_release_date')
    release_date_value = _parse_igdb_release_date(release_timestamp)
    release_date_value = _normalize_igdb_release_date_value(
        release_date,
        release_date_value,
        date_format,
    )
    release_date_display = _format_igdb_release_date_display(
        release_date,
        release_date_value,
        date_format,
    )

    return {
        'date': release_date_value,
        'date_format': date_format,
        'date_display': release_date_display,
    }


def query_igdb_trending_games(limit: int) -> list[dict[str, Any]]:
    visits = _request_igdb('popularity_primitives', (
        f'fields game_id,value; where popularity_type = {IGDB_VISITS_POPULARITY_TYPE}; '
        f'sort value desc; limit {limit * 2};'
    ))
    game_ids = list(dict.fromkeys(row['game_id'] for row in visits if isinstance(row.get('game_id'), int)))
    if not game_ids:
        return []

    ids = ','.join(map(str, game_ids))
    games = _request_igdb('games', (
        f'fields id,slug,name,summary,genres.name,platforms.name,cover.url,game_status.status,status,first_release_date,'
        f'{IGDB_RELEASE_DATE_FIELDS},total_rating,total_rating_count; '
        f'where id = ({ids}); limit {len(game_ids)};'
    ))
    games_by_id = {game['id']: game for game in games if game.get('slug')}
    results = []
    for game_id in game_ids:
        game = games_by_id.get(game_id)
        if game is None:
            continue

        release_info = _get_igdb_release_info(game)
        rating = game.get('total_rating')
        results.append({
            'id': game['slug'],
            'overview': game.get('summary') or '',
            'genres': ', '.join(g['name'] for g in game.get('genres', []) if g.get('name')),
            'platforms': ', '.join(p['name'] for p in game.get('platforms', []) if p.get('name')),
            'name': game.get('name') or '',
            'poster_path': format_igdb_image_url((game.get('cover') or {}).get('url'), 'cover_small'),
            'release_date': release_info['date'].isoformat() if release_info['date'] else None,
            'release_date_display': release_info['date_display'],
            'game_status': _get_igdb_game_status(game),
            'vote_average': rating / 10 if rating is not None else None,
            'vote_count': game.get('total_rating_count'),
        })
        if len(results) == limit:
            break

    return results


def _resolve_store_info(url: str, category: int | None) -> dict[str, Any] | None:
    if not url:
        return None

    store_info = IGDB_STORE_BY_CATEGORY.get(category)

    host = (urlparse(url).netloc or '').lower()
    for host_part, host_store_info in IGDB_STORE_BY_HOST:
        if host_part in host:
            store_info = host_store_info
            break

    if not store_info:
        return None

    return {
        'id': store_info['id'],
        'slug': store_info['slug'],
        'name': store_info['name'],
        'url': url,
    }


def get_game_search_results(
    query: str,
    page: int,
    page_size: int,
    game_types: list[int] | None = None,
    platform_ids: list[int] | None = None,
) -> dict[str, Any]:
    safe_page = max(int(page or 1), 1)
    safe_page_size = max(int(page_size or 12), 1)
    if not (query or '').strip():
        return {'results': [], 'has_next': False}

    normalized_game_types = None if game_types is None else sorted(set(game_types))
    normalized_platform_ids = None if platform_ids is None else sorted(set(platform_ids))
    if normalized_game_types == [] or normalized_platform_ids == []:
        return {'results': [], 'has_next': False}

    offset = (safe_page - 1) * safe_page_size
    request_limit = safe_page_size + 1
    safe_query = (query or '').replace('\\', '\\\\').replace('"', '\\"')
    game_filters = _build_igdb_game_filters(normalized_game_types, normalized_platform_ids)
    body = (
        f'search "{safe_query}"; '
        f'fields id,name,slug,category,game_type,game_status.status,status,first_release_date,'
        f'{IGDB_RELEASE_DATE_FIELDS},'
        f'cover.url,genres.name,platforms.id,platforms.name,keywords.name; '
        f'{game_filters}'
        f'limit {request_limit}; '
        f'offset {offset};'
    )
    games = _request_igdb('games', body)
    should_paginate_locally = not games
    if not games:
        # Fallback 1: simpler IGDB search payload can return matches when rich payload returns empty.
        try:
            games = query_igdb_games(
                query,
                limit=max(offset + request_limit, 20),
                game_types=normalized_game_types,
                platform_ids=normalized_platform_ids,
            )
        except Exception:
            games = []

    if not games:
        # Fallback 2: exact slug lookup (e.g. "Until Then" -> "until-then").
        slug_candidate = '-'.join((query or '').strip().lower().split())
        if slug_candidate:
            try:
                slug_game = query_igdb_game_by_slug(slug_candidate)
            except Exception:
                slug_game = None
            if slug_game and (
                normalized_game_types is None
                or _get_igdb_game_type(slug_game) in normalized_game_types
            ) and (
                normalized_platform_ids is None
                or bool(_get_igdb_platform_ids(slug_game).intersection(normalized_platform_ids))
            ):
                games = [slug_game]

    if should_paginate_locally:
        games = games[offset: offset + request_limit]

    has_next = len(games) > safe_page_size
    games = games[:safe_page_size]

    result = []
    for game in games or []:
        game_type = _get_igdb_game_type(game)
        release_info = _get_igdb_release_info(game)
        platforms = [{'platform': {'name': (item or {}).get('name', '')}} for item in (game.get('platforms') or [])]
        genres = [{'name': (item or {}).get('name', '')} for item in (game.get('genres') or [])]
        tags = [{'name': (item or {}).get('name', '')} for item in (game.get('keywords') or [])]
        result.append({
            'id': game.get('id'),
            'name': game.get('name') or '',
            'slug': game.get('slug') or '',
            'game_type': game_type,
            'category': game_type,
            'game_status': _get_igdb_game_status(game),
            'background_image': _format_igdb_cover_url((game.get('cover') or {}).get('url')),
            'released': release_info['date'].isoformat() if release_info['date'] else None,
            'released_display': release_info['date_display'],
            'released_format': release_info['date_format'],
            'genres': genres,
            'tags': tags,
            'platforms': platforms,
        })
    return {'results': result, 'has_next': has_next}


def query_igdb_game_by_id(igdb_id: int) -> Optional[dict[str, Any]]:
    body = (
        f'fields id,name,slug,category,game_type,game_status.status,status,first_release_date,'
        f'summary,rating,rating_count,aggregated_rating,'
        f'aggregated_rating_count,{IGDB_RELEASE_DATE_FIELDS},cover.url,url,'
        f'platforms.id,platforms.name,genres.id,genres.name,genres.slug,'
        f'involved_companies.developer,involved_companies.publisher,'
        f'involved_companies.company.id,involved_companies.company.name,'
        f'videos.name,videos.video_id,screenshots.id,screenshots.url,screenshots.width,screenshots.height,'
        f'websites.id,websites.url,websites.category,{IGDB_AGE_RATING_FIELDS}; '
        f'where id = {int(igdb_id)}; '
        f'limit 1;'
    )
    items = _request_igdb('games', body)
    return items[0] if items else None


def query_igdb_game_by_slug(slug: str) -> Optional[dict[str, Any]]:
    safe_slug = (slug or '').replace('\\', '\\\\').replace('"', '\\"')
    body = (
        f'fields id,name,slug,category,game_type,game_status.status,status,first_release_date,'
        f'summary,rating,rating_count,aggregated_rating,'
        f'aggregated_rating_count,{IGDB_RELEASE_DATE_FIELDS},cover.url,url,'
        f'platforms.id,platforms.name,genres.id,genres.name,genres.slug,'
        f'involved_companies.developer,involved_companies.publisher,'
        f'involved_companies.company.id,involved_companies.company.name,'
        f'videos.name,videos.video_id,screenshots.id,screenshots.url,screenshots.width,screenshots.height,'
        f'websites.id,websites.url,websites.category,{IGDB_AGE_RATING_FIELDS}; '
        f'where slug = "{safe_slug}"; '
        f'limit 1;'
    )
    items = _request_igdb('games', body)
    return items[0] if items else None


def resolve_igdb_game_details(game: Optional[Game], requested_slug: str) -> Optional[dict[str, Any]]:
    if game and game.igdb_id:
        item = query_igdb_game_by_id(game.igdb_id)
        if item:
            return item

    if game and game.igdb_slug:
        item = query_igdb_game_by_slug(game.igdb_slug)
        if item:
            return item

    item = query_igdb_game_by_slug(requested_slug)
    if item:
        return item

    fallback_name = (game.igdb_name if game else '')
    if fallback_name:
        candidates = query_igdb_games(fallback_name, limit=20)
        release_year = None
        if game and game.igdb_release_date:
            release_year = game.igdb_release_date.year
        ranked = rank_igdb_matches(fallback_name, requested_slug, release_year, candidates)
        if ranked and ranked[0].get('score', 0) >= 70:
            return ranked[0].get('candidate')

    return None


def _get_igdb_pegi_rating(igdb_game: dict[str, Any]) -> str:
    for age_rating in igdb_game.get('age_ratings') or []:
        if age_rating.get('organization') != IGDB_PEGI_ORGANIZATION_ID:
            continue
        rating = ((age_rating.get('rating_category') or {}).get('rating') or '').strip()
        if rating:
            return rating
    return ''


def get_igdb_game_new_fields(igdb_game: dict[str, Any]) -> dict[str, Any]:
    platforms = objects_to_str(igdb_game.get('platforms') or [])
    release_info = _get_igdb_release_info(igdb_game)
    first_release_date = release_info['date']
    release_year = first_release_date.year if first_release_date else None
    videos_count = len(igdb_game.get('videos') or [])
    screenshots_count = len(igdb_game.get('screenshots') or [])
    cover_url = _format_igdb_cover_url((igdb_game.get('cover') or {}).get('url'))
    return {
        'igdb_id': igdb_game.get('id'),
        'igdb_name': igdb_game.get('name') or '',
        'igdb_slug': igdb_game.get('slug') or '',
        'igdb_game_type': _get_igdb_game_type(igdb_game),
        'igdb_game_status': _get_igdb_game_status(igdb_game),
        'igdb_year': release_year,
        'igdb_release_date': first_release_date,
        'igdb_release_date_format': release_info['date_format'],
        'igdb_release_date_display': release_info['date_display'] or '',
        'igdb_summary': igdb_game.get('summary') or '',
        'igdb_rating': igdb_game.get('rating'),
        'igdb_rating_count': igdb_game.get('rating_count'),
        'igdb_aggregated_rating': igdb_game.get('aggregated_rating'),
        'igdb_aggregated_rating_count': igdb_game.get('aggregated_rating_count'),
        'igdb_cover_url': cover_url,
        'igdb_platforms': platforms,
        'igdb_videos_count': videos_count,
        'igdb_screenshots_count': screenshots_count,
        'igdb_url': igdb_game.get('url') or '',
        'igdb_pegi_rating': _get_igdb_pegi_rating(igdb_game),
        'igdb_last_update': timezone.now(),
    }


async def update_game_genres_from_igdb(game: Game, igdb_game: dict[str, Any]) -> None:
    existing_links = GameGenre.objects.filter(game=game)
    new_links = []
    to_delete_ids = []

    for genre in igdb_game.get('genres') or []:
        genre_id = genre.get('id')
        if genre_id is None:
            continue
        genre_obj, _ = await Genre.objects.aget_or_create(
            igdb_id=genre_id,
            defaults={
                'igdb_name': genre.get('name') or '',
                'igdb_slug': (genre.get('slug') or ''),
            },
        )
        update_fields = {}
        if genre.get('name') and genre_obj.igdb_name != genre.get('name'):
            update_fields['igdb_name'] = genre.get('name')
        if genre.get('slug') and genre_obj.igdb_slug != genre.get('slug'):
            update_fields['igdb_slug'] = genre.get('slug')
        if update_fields:
            for key, value in update_fields.items():
                setattr(genre_obj, key, value)
            await genre_obj.asave(update_fields=tuple(update_fields.keys()))

        link, _ = await GameGenre.objects.aget_or_create(game=game, genre=genre_obj)
        new_links.append(link)

    async for existing_link in existing_links:
        if existing_link not in new_links:
            to_delete_ids.append(existing_link.id)
    if to_delete_ids:
        await GameGenre.objects.filter(id__in=to_delete_ids).adelete()


async def update_game_developers_from_igdb(game: Game, igdb_game: dict[str, Any]) -> None:
    existing_links = GameDeveloper.objects.filter(game=game).select_related('developer')
    new_links = []
    to_delete_ids = []

    for index, involved in enumerate(igdb_game.get('involved_companies') or []):
        if not involved.get('developer'):
            continue
        company = involved.get('company') or {}
        developer_id = company.get('id')
        developer_name = company.get('name')
        if developer_id is None or not developer_name:
            continue

        developer_obj, _ = await Developer.objects.aget_or_create(
            igdb_id=developer_id,
            defaults={'name': developer_name},
        )
        update_fields = {}
        if developer_obj.name != developer_name:
            update_fields['name'] = developer_name
        if developer_obj.is_publisher:
            update_fields['is_publisher'] = False
        if update_fields:
            for key, value in update_fields.items():
                setattr(developer_obj, key, value)
            await developer_obj.asave(update_fields=tuple(update_fields.keys()))

        link, _ = await GameDeveloper.objects.aget_or_create(
            game=game,
            developer=developer_obj,
            defaults={'sort_order': index},
        )
        if link.sort_order != index:
            link.sort_order = index
            await link.asave(update_fields=('sort_order',))
        new_links.append(link)

    async for existing_link in existing_links:
        if existing_link not in new_links:
            to_delete_ids.append(existing_link.id)
    if to_delete_ids:
        await GameDeveloper.objects.filter(id__in=to_delete_ids).adelete()


async def update_game_publishers_from_igdb(game: Game, igdb_game: dict[str, Any]) -> None:
    existing_links = GamePublisher.objects.filter(game=game).select_related('publisher')
    new_links = []
    to_delete_ids = []

    for index, involved in enumerate(igdb_game.get('involved_companies') or []):
        if not involved.get('publisher'):
            continue
        company = involved.get('company') or {}
        publisher_id = company.get('id')
        publisher_name = company.get('name')
        if publisher_id is None or not publisher_name:
            continue

        publisher_obj, _ = await Developer.objects.aget_or_create(
            igdb_id=publisher_id,
            defaults={
                'name': publisher_name,
                'is_publisher': True,
            },
        )
        if publisher_obj.name != publisher_name:
            publisher_obj.name = publisher_name
            await publisher_obj.asave(update_fields=('name',))

        link, _ = await GamePublisher.objects.aget_or_create(
            game=game,
            publisher=publisher_obj,
            defaults={'sort_order': index},
        )
        if link.sort_order != index:
            link.sort_order = index
            await link.asave(update_fields=('sort_order',))
        new_links.append(link)

    async for existing_link in existing_links:
        if existing_link not in new_links:
            to_delete_ids.append(existing_link.id)
    if to_delete_ids:
        await GamePublisher.objects.filter(id__in=to_delete_ids).adelete()


async def update_game_media_from_igdb(game: Game, igdb_game: dict[str, Any]) -> None:
    videos = igdb_game.get('videos') or []
    screenshots = igdb_game.get('screenshots') or []

    existing_trailers = GameVideo.objects.filter(
        game=game,
        video__source=Video.SOURCE_IGDB,
    ).select_related('video')
    new_trailers = []
    trailers_to_delete = []
    for index, video in enumerate(videos):
        video_item_id = video.get('id')
        video_id = video.get('video_id')
        if not video_id:
            continue
        trailer_url = f'https://www.youtube.com/watch?v={video_id}'
        trailer, _ = await Video.objects.aget_or_create(
            source=Video.SOURCE_IGDB,
            url=trailer_url,
            defaults={
                'platform': 'YouTube',
                'type': Video.TYPE_TRAILER,
            },
        )
        await update_fields_if_needed_async(trailer, {
            'external_id': str(video_item_id or ''),
            'name': video.get('name') or '',
            'url': trailer_url,
            'source': Video.SOURCE_IGDB,
            'platform': 'YouTube',
            'type': Video.TYPE_TRAILER,
        })
        game_video, _ = await GameVideo.objects.aget_or_create(
            game=game,
            video=trailer,
            defaults={'sort_order': index},
        )
        if game_video.sort_order != index:
            game_video.sort_order = index
            await game_video.asave(update_fields=('sort_order',))
        new_trailers.append(game_video)

    async for existing_trailer in existing_trailers:
        if existing_trailer not in new_trailers:
            trailers_to_delete.append(existing_trailer.id)
    if trailers_to_delete:
        await GameVideo.objects.filter(id__in=trailers_to_delete).adelete()

    existing_screenshots = GameScreenshot.objects.filter(game=game)
    new_screenshots = []
    screenshots_to_delete = []
    for index, screenshot in enumerate(screenshots):
        image_url = _format_igdb_image_url(screenshot.get('url'))
        if not image_url:
            continue
        screenshot_id = screenshot.get('id')
        lookup = {'game': game, 'igdb_id': screenshot_id} if screenshot_id is not None else {
            'game': game,
            'image': image_url,
        }
        game_screenshot, _ = await GameScreenshot.objects.aget_or_create(
            **lookup,
            defaults={'image': image_url, 'sort_order': index},
        )
        await update_fields_if_needed_async(game_screenshot, {
            'igdb_id': screenshot.get('id'),
            'image': image_url,
            'width': screenshot.get('width'),
            'height': screenshot.get('height'),
            'sort_order': index,
        })
        new_screenshots.append(game_screenshot)

    async for existing_screenshot in existing_screenshots:
        if existing_screenshot not in new_screenshots:
            screenshots_to_delete.append(existing_screenshot.id)
    if screenshots_to_delete:
        await GameScreenshot.objects.filter(id__in=screenshots_to_delete).adelete()


async def update_game_stores_from_igdb(game: Game, igdb_game: dict[str, Any]) -> None:
    websites = igdb_game.get('websites') or []

    resolved_stores = []
    seen_store_slugs = set()
    for website in websites:
        website_url = (website.get('url') or '').strip()
        website_category = website.get('category')
        resolved = _resolve_store_info(website_url, website_category)
        if not resolved:
            continue
        if resolved['slug'] in seen_store_slugs:
            continue
        seen_store_slugs.add(resolved['slug'])
        resolved_stores.append(resolved)

    existing_links = GameStore.objects.filter(game=game).select_related('store')
    new_links = []
    to_delete_ids = []

    for store_info in resolved_stores:
        store = await Store.objects.filter(igdb_slug=store_info['slug']).afirst()
        if store is None:
            store = await Store.objects.filter(igdb_id=store_info['id']).afirst()
        if store is None:
            store = await Store.objects.acreate(
                igdb_id=store_info['id'],
                igdb_name=store_info['name'],
                igdb_slug=store_info['slug'],
            )
        else:
            await update_fields_if_needed_async(store, {
                'igdb_name': store_info['name'],
                'igdb_slug': store_info['slug'],
            })

        game_store = await GameStore.objects.filter(game=game, store=store).afirst()
        if game_store is None:
            game_store = await GameStore.objects.acreate(
                game=game,
                store=store,
                url=store_info['url'],
            )
        else:
            await update_fields_if_needed_async(game_store, {'url': store_info['url']})
        new_links.append(game_store)

    async for existing_link in existing_links:
        if existing_link not in new_links:
            to_delete_ids.append(existing_link.id)
    if to_delete_ids:
        await GameStore.objects.filter(id__in=to_delete_ids).adelete()


_MAX_BEAT_TIME_HOURS = Decimal('999999.99')


def _seconds_to_hours(value: Any) -> Decimal | None:
    if value is None:
        return None
    try:
        seconds = int(value)
    except (TypeError, ValueError):
        return None
    if seconds <= 0:
        return None
    hours = (Decimal(seconds) / Decimal(3600)).quantize(Decimal('0.01'))
    return min(hours, _MAX_BEAT_TIME_HOURS)


def query_igdb_game_time_to_beat(igdb_game_id: int) -> Optional[dict[str, Any]]:
    body = (
        f'fields id,game_id,hastily,normally,completely,count; '
        f'where game_id = {int(igdb_game_id)}; '
        f'limit 1;'
    )
    items = _request_igdb('game_time_to_beats', body)
    return items[0] if items else None


def attach_igdb_game_time_to_beat(igdb_game: dict[str, Any], game: Game | None = None) -> dict[str, Any]:
    if 'game_time_to_beat' in igdb_game:
        return igdb_game

    igdb_game_id = igdb_game.get('id') or getattr(game, 'igdb_id', None)
    if not igdb_game_id:
        return igdb_game

    try:
        game_time_to_beat = query_igdb_game_time_to_beat(int(igdb_game_id))
    except Exception:
        # An absent key tells the write phase to preserve existing beat times.
        return igdb_game

    result = dict(igdb_game)
    result['game_time_to_beat'] = game_time_to_beat
    return result


async def update_game_beat_times_from_igdb(game: Game, igdb_game: dict[str, Any]) -> None:
    if 'game_time_to_beat' not in igdb_game:
        return

    game_time_to_beat = igdb_game.get('game_time_to_beat')
    if isinstance(game_time_to_beat, list):
        game_time_to_beat = game_time_to_beat[0] if game_time_to_beat else None
    if not isinstance(game_time_to_beat, dict):
        game_time_to_beat = None

    type_to_value = {
        GameBeatTime.TYPE_MAIN: (game_time_to_beat or {}).get('hastily'),
        GameBeatTime.TYPE_EXTRA: (game_time_to_beat or {}).get('normally'),
        GameBeatTime.TYPE_COMPLETE: (game_time_to_beat or {}).get('completely'),
    }

    existing_entries = GameBeatTime.objects.filter(game=game, source=GameBeatTime.SOURCE_IGDB)
    upserted_ids = []
    for beat_time_type, raw_value in type_to_value.items():
        hours_value = _seconds_to_hours(raw_value)
        if hours_value is None:
            continue

        beat_time = await GameBeatTime.objects.filter(
            game=game,
            source=GameBeatTime.SOURCE_IGDB,
            type=beat_time_type,
        ).afirst()
        if beat_time is None:
            beat_time = await GameBeatTime.objects.acreate(
                game=game,
                source=GameBeatTime.SOURCE_IGDB,
                type=beat_time_type,
                hours=hours_value,
                last_update=timezone.now(),
            )
        else:
            await update_fields_if_needed_async(beat_time, {'hours': hours_value, 'last_update': timezone.now()})
        upserted_ids.append(beat_time.id)

    if upserted_ids:
        await existing_entries.exclude(id__in=upserted_ids).adelete()
    else:
        await existing_entries.adelete()


def rank_igdb_matches(
    game_name: str,
    game_slug: str | None,
    game_release_year: int | None,
    candidates: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    normalized_name = _normalize(game_name)
    normalized_slug = _normalize((game_slug or '').replace('-', ' '))
    ranked: list[dict[str, Any]] = []

    for candidate in candidates:
        candidate_name = candidate.get('name') or ''
        candidate_slug = candidate.get('slug') or ''
        candidate_name_norm = _normalize(candidate_name)
        candidate_slug_norm = _normalize(candidate_slug.replace('-', ' '))

        name_ratio = SequenceMatcher(None, normalized_name, candidate_name_norm).ratio()
        slug_ratio = SequenceMatcher(None, normalized_slug, candidate_slug_norm).ratio() if normalized_slug else 0.0
        score = max(name_ratio, slug_ratio) * 100

        ts = candidate.get('first_release_date')
        candidate_year = None
        if isinstance(ts, int):
            candidate_year = time.gmtime(ts).tm_year

        if game_release_year is not None and candidate_year is not None:
            score -= min(abs(game_release_year - candidate_year) * 4, 20)

        ranked.append({
            'score': round(score, 2),
            'candidate': candidate,
            'release_year': candidate_year,
            'name_ratio': round(name_ratio, 4),
            'slug_ratio': round(slug_ratio, 4),
        })

    return sorted(ranked, key=lambda item: item['score'], reverse=True)


def _studio_summary(company: dict) -> dict:
    return {
        'id': company['id'],
        'name': company['name'],
        'logo': format_igdb_image_url((company.get('logo') or {}).get('url'), 'original'),
        'founded': (_format_igdb_release_date(company.get('start_date')) or '')[:4],
    }


def search_igdb_studios(query: str, page: int, page_size: int) -> dict:
    name = json.dumps(query, ensure_ascii=False)
    companies = _request_igdb('companies', (
        f'fields name,logo.url,start_date; where name ~ *{name}*; '
        f'sort name asc; limit {page_size + 1}; offset {(page - 1) * page_size};'
    ))
    return {
        'results': [_studio_summary(company) for company in companies[:page_size]],
        'has_next': len(companies) > page_size,
    }


def query_igdb_studio(studio_id: int) -> dict | None:
    companies = _request_igdb('companies', (
        'fields name,description,logo.url,start_date,parent.name,'
        'developed.first_release_date,developed.game_type,developed.version_parent,'
        'published.first_release_date,published.game_type,published.version_parent; '
        f'where id = {studio_id}; limit 1;'
    ))
    if not companies:
        return None
    company = companies[0]
    return {
        **_studio_summary(company),
        'description': company.get('description', ''),
        'parent': (company.get('parent') or {}).get('name', ''),
        'developed': company.get('developed') or [],
        'published': company.get('published') or [],
    }


def query_igdb_studio_games(ids: list[int]) -> list[dict]:
    games = _request_igdb('games', (
        'fields name,slug,cover.url,first_release_date,rating,aggregated_rating; '
        f'where id = ({",".join(map(str, ids))}); '
        f'limit {len(ids)};'
    ))
    return [{
        'id': game['id'],
        'name': game['name'],
        'slug': game['slug'],
        'poster': _format_igdb_cover_url((game.get('cover') or {}).get('url')),
        'year': (_format_igdb_release_date(game.get('first_release_date')) or '')[:4],
        'rating': game.get('rating') or game.get('aggregated_rating'),
    } for game in games if game.get('slug')]
