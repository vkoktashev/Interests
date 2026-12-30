from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from analytics.services.score_comparison import get_score_comparison
from analytics.services.user_stats import (
    InvalidPersonalityTypeError,
    get_liked_works,
    get_top_personalities,
    get_user_stats,
)
from users.functions import is_user_available
from users.models import User
from utils.constants import ERROR, ID_VALUE_ERROR, USER_NOT_FOUND


class UserAnalyticsView(APIView):
    def get(self, request, user_id):
        user, error_response = _resolve_available_user(user_id, request.user)
        if error_response is not None:
            return error_response

        return Response(
            get_user_stats(user, request.query_params.get('tz'), request=request),
            status=status.HTTP_200_OK,
        )


class ScoreComparisonView(APIView):
    def get(self, request, user_id):
        user, error_response = _resolve_available_user(user_id, request.user)
        if error_response is not None:
            return error_response
        return Response(get_score_comparison(user))


class TopPersonalitiesView(APIView):
    def get(self, request, user_id):
        user, error_response = _resolve_available_user(user_id, request.user)
        if error_response is not None:
            return error_response

        try:
            results = get_top_personalities(
                user, request.query_params.get('type'), request.query_params.get('page', 1),
            )
        except InvalidPersonalityTypeError:
            return Response(
                {ERROR: 'Type must be one of: actors, directors, studios.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(results)


class LikedWorksView(APIView):
    def get(self, request, user_id, person_id, include_shows=True):
        user, error_response = _resolve_available_user(user_id, request.user)
        if error_response is not None:
            return error_response
        try:
            works = get_liked_works(user, request.query_params.get('type'), person_id, include_shows=include_shows)
        except InvalidPersonalityTypeError:
            return Response({ERROR: 'Type must be actors or directors.'}, status=status.HTTP_400_BAD_REQUEST)
        return Response(works)


def _resolve_available_user(user_id, current_user):
    try:
        user_id = int(user_id)
    except (TypeError, ValueError):
        return None, Response({ERROR: ID_VALUE_ERROR}, status=status.HTTP_400_BAD_REQUEST)

    if current_user.pk == user_id:
        user = current_user
    else:
        try:
            user = User.objects.get(pk=user_id)
        except User.DoesNotExist:
            return None, Response({ERROR: USER_NOT_FOUND}, status=status.HTTP_404_NOT_FOUND)

    if not is_user_available(current_user, user):
        return None, Response(status=status.HTTP_403_FORBIDDEN)
    return user, None
