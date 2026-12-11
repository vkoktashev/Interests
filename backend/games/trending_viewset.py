from rest_framework import status
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from games.services.catalog import IgdbUnavailableError, get_trending_games
from utils.constants import IGDB_UNAVAILABLE
from utils.swagger import openapi, swagger_auto_schema


class TrendingGamesViewSet(GenericViewSet):
    @swagger_auto_schema(responses={
        200: openapi.Response('Top six games by IGDB visits'),
        503: openapi.Response('IGDB unavailable'),
    })
    def list(self, request, *args, **kwargs):
        try:
            games = get_trending_games()
        except IgdbUnavailableError:
            return Response({'error': IGDB_UNAVAILABLE}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        return Response({'results': games})
