from hashlib import sha256

from django.core.cache import cache
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.viewsets import ViewSet

from games.integrations.igdb import query_igdb_studio, query_igdb_studio_games, search_igdb_studios
from games.models import UserGame
from integrations import ExternalIntegrationError
from utils.constants import ERROR, IGDB_UNAVAILABLE
from utils.functions import get_page_size

PAGE_SIZE = 30
CACHE_SECONDS = 60 * 60
STANDALONE_GAME_TYPES = {0, 8, 9}  # Main game, remake, remaster.


class StudioViewSet(ViewSet):
    lookup_value_regex = r'[1-9][0-9]{0,9}'

    def list(self, request):
        query = request.query_params.get('query', '').strip()
        if not query:
            return Response({'results': [], 'has_next': False})
        page = request.query_params.get('page', '1')
        if len(query) > 200 or not page.isdecimal() or len(page) > 6 or int(page) < 1:
            raise ValidationError('Некорректный запрос или номер страницы.')
        page_size = min(get_page_size(request.query_params.get('page_size', 12)), 50)
        try:
            return Response(search_igdb_studios(query, int(page), page_size))
        except ExternalIntegrationError:
            return Response({ERROR: IGDB_UNAVAILABLE}, status=503)

    def retrieve(self, request, pk=None):
        role = request.query_params.get('role', 'all')
        page = request.query_params.get('page', '1')
        if role not in ('all', 'developed', 'published') or not page.isdecimal() or len(page) > 6 or int(page) < 1:
            raise ValidationError('Некорректная роль или страница.')

        try:
            return Response(get_studio_payload(
                int(pk), request.user, role, int(page),
                mine=request.query_params.get('mine') == '1',
                games_only=request.query_params.get('games_only') == '1',
            ))
        except ExternalIntegrationError:
            return Response({ERROR: IGDB_UNAVAILABLE}, status=503)


def get_studio_payload(studio_id, user, role, page, *, mine, games_only):
    studio = cache.get_or_set(
        f'igdb:studio:profile:v2:{studio_id}', lambda: query_igdb_studio(studio_id), CACHE_SECONDS,
    )
    if not studio:
        raise NotFound('Студия не найдена.')

    # Keep undated games last and break ties consistently across pages.
    dates = {
        game['id']: game.get('first_release_date', float('-inf'))
        for game in studio['developed'] + studio['published']
    }

    def game_ids(credits):
        return {
            game['id'] for game in credits
            if not games_only or (
                game.get('game_type') in STANDALONE_GAME_TYPES and not game.get('version_parent')
            )
        }

    developed = game_ids(studio['developed'])
    published = game_ids(studio['published'])
    all_ids = developed | published
    personal = {}
    if user.is_authenticated:
        entries = UserGame.objects.filter(
            user=user, game__igdb_id__in=all_ids,
        ).exclude(status=UserGame.STATUS_NOT_PLAYED).values_list('game__igdb_id', 'status', 'score')
        labels = dict(UserGame.STATUS_CHOICES)
        personal = {key: {'user_status': labels[status], 'user_score': score} for key, status, score in entries}

    groups = {'all': all_ids, 'developed': developed, 'published': published}
    if mine:
        groups = {key: ids.intersection(personal) for key, ids in groups.items()}

    ids = sorted(groups[role], key=lambda key: (dates[key], key), reverse=True)
    offset = (page - 1) * PAGE_SIZE
    games = []
    selected = ids[offset:offset + PAGE_SIZE]
    if selected:
        # Cache only public IGDB fields. The selected IDs can differ for each personal list.
        selection = sha256(str(selected).encode()).hexdigest()
        games = cache.get_or_set(
            f'igdb:studio:games:{selection}',
            lambda: query_igdb_studio_games(selected),
            CACHE_SECONDS,
        )

    games_by_id = {game['id']: game for game in games}
    return {
        **{key: studio[key] for key in ('name', 'description', 'logo', 'founded', 'parent')},
        'counts': {key: len(values) for key, values in groups.items()},
        'page_size': PAGE_SIZE,
        'games': [{
            **games_by_id[key],
            **personal.get(key, {}),
            'developed': key in developed,
            'published': key in published,
        } for key in selected if key in games_by_id],
    }
