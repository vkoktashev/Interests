from django.utils import timezone
from rest_framework import mixins, serializers, status
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from shows.selectors import get_unwatched_count
from users.functions import is_user_available
from users.models import User
from users.selectors import (
    InvalidRandomCountError,
    get_plan_reminders,
    get_random_entries,
    get_random_genres,
    get_random_partner_candidates,
    get_random_partners,
    get_release_calendar,
    get_release_count,
    get_user_friends_list,
    get_user_games_list,
    get_user_movies_list,
    get_user_profile_payload,
    get_user_shows_list,
    get_user_tracked_people,
)
from users.serializers import (
    LogReactionSerializer,
    LogReactionUsersSerializer,
    SettingsSerializer,
    UserSerializer,
)
from users.services.profile_background import profile_background_url, with_activity_background
from users.services.logs import (
    InvalidLogTypeError,
    LogNotFoundError,
    delete_user_log,
    friends_feed_user_ids,
    get_logs,
    get_log_model,
    get_user_by_id,
    unread_friends_count,
)
from users.services.reactions import get_log_reaction_users, set_log_reaction
from users.services.tracking import update_follow, update_user_settings
from utils.constants import (
    CANNOT_DELETE_ANOTHER_USER_LOG,
    ERROR,
    ID_VALUE_ERROR,
    LOG_NOT_FOUND,
    TYPE_GAME,
    TYPE_MOVIE,
    TYPE_PERSON,
    TYPE_SHOW,
    TYPE_USER,
    USER_NOT_FOUND,
    WRONG_LOG_TYPE,
)


DEFAULT_LOG_FILTERS = (TYPE_GAME, TYPE_MOVIE, TYPE_SHOW, TYPE_USER, TYPE_PERSON)
RANDOM_GENRE_PARAMS = {'games': 'gameGenreIds[]', 'movies': 'movieGenreIds[]', 'shows': 'showGenreIds[]'}


class UserViewSet(GenericViewSet, mixins.RetrieveModelMixin):
    serializer_class = UserSerializer
    queryset = User.objects.all()

    @action(detail=False, methods=['get'], permission_classes=[AllowAny])
    def log_reaction_users(self, request):
        serializer = LogReactionUsersSerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            model = get_log_model(data['type'])
        except InvalidLogTypeError:
            return Response({ERROR: WRONG_LOG_TYPE}, status=status.HTTP_400_BAD_REQUEST)
        return Response(get_log_reaction_users(model, data['id'], request.user, data['emoji'], data['page']))

    @action(detail=False, methods=['put'], permission_classes=[IsAuthenticated])
    def log_reaction(self, request):
        serializer = LogReactionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            model = get_log_model(data['type'])
        except InvalidLogTypeError:
            return Response({ERROR: WRONG_LOG_TYPE}, status=status.HTTP_400_BAD_REQUEST)
        reactions = set_log_reaction(model, data['id'], request.user, data['emoji'])
        return Response({'reactions': reactions})

    @action(detail=True, methods=['get', 'delete'])
    def log(self, request, **kwargs):
        user, error_response = _resolve_user(kwargs.get('pk'), request.user)
        if error_response is not None:
            return error_response

        if request.method == 'GET':
            if not is_user_available(request.user, user):
                return Response(status=status.HTTP_403_FORBIDDEN)
            results, count = get_logs(
                (user,),
                request.GET.get('page_size'),
                request.GET.get('page'),
                request.GET.get('query', ''),
                request.query_params.getlist('filters[]', DEFAULT_LOG_FILTERS),
                actions=request.query_params.getlist('actions[]'),
                request=request,
            )
            return Response({
                'log': results,
                'count': count,
                'compact_feed': bool(getattr(request.user, 'compact_feed', False)),
            })

        if request.user != user:
            return Response({ERROR: CANNOT_DELETE_ANOTHER_USER_LOG}, status=status.HTTP_403_FORBIDDEN)
        try:
            delete_user_log(user, request.data.get('id'), request.data.get('type'))
        except InvalidLogTypeError:
            return Response({ERROR: WRONG_LOG_TYPE}, status=status.HTTP_400_BAD_REQUEST)
        except ValueError:
            return Response({ERROR: ID_VALUE_ERROR}, status=status.HTTP_400_BAD_REQUEST)
        except LogNotFoundError:
            return Response({ERROR: LOG_NOT_FOUND}, status=status.HTTP_404_NOT_FOUND)
        data = with_activity_background(request)
        return Response(data) if data else Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def friends_log(self, request):
        seen_through = timezone.now()
        followed_user_ids = friends_feed_user_ids(request.user)
        results, count = get_logs(
            followed_user_ids,
            request.GET.get('page_size'),
            request.GET.get('page'),
            request.GET.get('query', ''),
            request.query_params.getlist('filters[]', DEFAULT_LOG_FILTERS),
            actions=request.query_params.getlist('actions[]'),
            request=request,
        )
        return Response({
            'seen_through': seen_through,
            'log': results,
            'count': count,
            'compact_feed': request.user.compact_feed,
        })

    @action(detail=False, methods=['put'], permission_classes=[IsAuthenticated])
    def friends_log_seen(self, request):
        through = serializers.DateTimeField().run_validation(request.data.get('seen_through'))
        through = min(through, timezone.now())
        User.objects.filter(pk=request.user.pk, friends_feed_seen_at__lt=through).update(friends_feed_seen_at=through)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=['get'], permission_classes=[AllowAny])
    def navigation_counts(self, request):
        user = request.user if request.user.is_authenticated else None
        day = serializers.DateField().run_validation(request.query_params.get('day'))
        return Response({
            'calendar': get_release_count(day, user),
            'unwatched': get_unwatched_count(user) if user else 0,
            'friends': unread_friends_count(user) if user else 0,
        })

    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def plan_reminders(self, request):
        return Response(get_plan_reminders(request))

    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def release_calendar(self, request):
        return Response(
            get_release_calendar(request, user=request.user),
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=['get'], permission_classes=[AllowAny], authentication_classes=[])
    def full_release_calendar(self, request):
        return Response(get_release_calendar(request), status=status.HTTP_200_OK)

    def retrieve(self, request, *args, **kwargs):
        user, error_response = _resolve_user(kwargs.get('pk'), request.user)
        if error_response is not None:
            return error_response
        return Response(get_user_profile_payload(request, user))

    @action(detail=True, methods=['get'])
    def friends(self, request, **kwargs):
        return _available_user_response(request, kwargs.get('pk'), get_user_friends_list)

    @action(detail=True, methods=['get'])
    def games(self, request, **kwargs):
        return _available_user_response(request, kwargs.get('pk'), get_user_games_list)

    @action(detail=True, methods=['get'])
    def movies(self, request, **kwargs):
        return _available_user_response(request, kwargs.get('pk'), lambda user: get_user_movies_list(request, user))

    @action(detail=True, methods=['get'])
    def shows(self, request, **kwargs):
        return _available_user_response(request, kwargs.get('pk'), lambda user: get_user_shows_list(request, user))

    @action(detail=True, methods=['get'])
    def people(self, request, **kwargs):
        return _available_user_response(request, kwargs.get('pk'), lambda user: get_user_tracked_people(request, user))

    @action(detail=True, methods=['put'])
    def follow(self, request, **kwargs):
        user, error_response = _resolve_user(kwargs.get('pk'), request.user)
        if error_response is not None:
            return error_response
        if not is_user_available(request.user, user):
            return Response(status=status.HTTP_403_FORBIDDEN)
        return Response(
            update_follow(request.user, user, request.data),
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=['get', 'patch'], permission_classes=[IsAuthenticated])
    def user_settings(self, request):
        if request.method == 'GET':
            return Response(SettingsSerializer(request.user).data, status=status.HTTP_200_OK)
        settings = update_user_settings(request.user, request.data)
        return Response({**settings, 'personal_background': profile_background_url(request, request.user)})

    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def random_partners(self, request):
        return Response(get_random_partners(request.user, request.GET.get('query', '').strip()))

    @action(detail=False, methods=['get'], permission_classes=[AllowAny])
    def random_genres(self, request):
        return Response(get_random_genres())

    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def random(self, request):
        categories = request.query_params.getlist('categories[]')
        try:
            genre_ids = {
                category: {int(value) for value in request.query_params.getlist(param)}
                for category, param in RANDOM_GENRE_PARAMS.items() if category in categories
            }
        except ValueError:
            return Response({ERROR: 'Некорректный идентификатор жанра'}, status=status.HTTP_400_BAD_REQUEST)
        if any(not 1 <= genre_id <= 2147483647 for ids in genre_ids.values() for genre_id in ids):
            return Response({ERROR: 'Некорректный идентификатор жанра'}, status=status.HTTP_400_BAD_REQUEST)

        other_user = None
        other_user_id = request.GET.get('otherUserId')
        if other_user_id:
            try:
                other_user_id = int(other_user_id)
            except (TypeError, ValueError):
                return Response({ERROR: ID_VALUE_ERROR}, status=status.HTTP_400_BAD_REQUEST)
            if other_user_id == request.user.id:
                return Response({ERROR: 'Выберите другого пользователя'}, status=status.HTTP_400_BAD_REQUEST)
            other_user = get_random_partner_candidates(request.user).filter(pk=other_user_id).first()
            if other_user is None:
                if User.objects.filter(pk=other_user_id, is_active=True).exists():
                    return Response({ERROR: 'Профиль пользователя недоступен'}, status=status.HTTP_403_FORBIDDEN)
                return Response({ERROR: USER_NOT_FOUND}, status=status.HTTP_404_NOT_FOUND)
        try:
            entries = get_random_entries(
                request,
                categories,
                request.GET.get('count', 10),
                ended_only=request.GET.get('endedOnly', '') == 'true',
                all_from_db=request.GET.get('allFromDb', '') == 'true',
                other_user=other_user,
                genre_ids=genre_ids,
            )
        except InvalidRandomCountError:
            return Response(status=status.HTTP_400_BAD_REQUEST)
        return Response(entries, status=status.HTTP_200_OK)


def _available_user_response(request, user_id, get_data):
    user, error_response = _resolve_user(user_id, request.user)
    if error_response is not None:
        return error_response
    if not is_user_available(request.user, user):
        return Response(status=status.HTTP_403_FORBIDDEN)
    return Response(get_data(user))


def _resolve_user(user_id, current_user):
    try:
        return get_user_by_id(user_id, current_user), None
    except ValueError:
        return None, Response({ERROR: ID_VALUE_ERROR}, status=status.HTTP_400_BAD_REQUEST)
    except User.DoesNotExist:
        return None, Response({ERROR: USER_NOT_FOUND}, status=status.HTTP_404_NOT_FOUND)
