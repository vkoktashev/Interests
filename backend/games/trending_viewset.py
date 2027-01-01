from rest_framework import status
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from games.models import UserGame
from games.services.catalog import IgdbUnavailableError, get_trending_games
from utils.constants import IGDB_UNAVAILABLE
from utils.swagger import openapi, swagger_auto_schema


class TrendingGamesViewSet(GenericViewSet):
    @swagger_auto_schema(responses={
        200: openapi.Response('Top 20 games by IGDB visits'),
        503: openapi.Response('IGDB unavailable'),
    })
    def list(self, request, *args, **kwargs):
        try:
            games = get_trending_games()
        except IgdbUnavailableError:
            return Response({'error': IGDB_UNAVAILABLE}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        if request.user.is_authenticated:
            statuses = dict(UserGame.objects.filter(
                user=request.user, game__igdb_slug__in=[game['id'] for game in games],
            ).values_list('game__igdb_slug', 'status'))
            games = [dict(game, user_status=statuses.get(game['id'])) for game in games]
        return Response({'results': games})
