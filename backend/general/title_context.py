from asgiref.sync import async_to_sync
from django.shortcuts import get_object_or_404
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.exceptions import APIException, NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from content_collections.models import Collection
from content_collections.selectors import get_collection_choices
from content_collections.services.collections import (
    CollectionInputError, CollectionItemNotFoundError, add_collection_item, remove_collection_item,
)
from games.models import Game, UserGame
from games.services import catalog as game_catalog, tracking as game_tracking
from integrations import ExternalIntegrationError
from movies.models import Movie, UserMovie
from movies.services import catalog as movie_catalog, tracking as movie_tracking
from shows.models import Show, UserShow
from shows.services import catalog as show_catalog, tracking as show_tracking
from users.services.profile_background import with_activity_background
from utils.constants import TYPE_GAME, TYPE_MOVIE, TYPE_SHOW


class CatalogUnavailable(APIException):
    status_code = 503
    default_detail = 'Каталог временно недоступен.'


class CollectionChange(serializers.Serializer):
    collection_id = serializers.IntegerField(min_value=1, max_value=2**63 - 1)
    action = serializers.ChoiceField(choices=('add_item', 'remove_item'))


class TrackingChange(serializers.Serializer):
    status = serializers.CharField(required=False)
    score = serializers.IntegerField(min_value=0, max_value=10, required=False)

    def validate(self, attrs):
        if not attrs:
            raise ValidationError('Укажите статус или оценку.')
        if 'status' in attrs and attrs['status'] not in dict(self.context['choices']).values():
            raise ValidationError('Неизвестный статус.')
        return attrs


# Only the public slug / TMDB ID crosses the API boundary.
TITLE_MODELS = {
    TYPE_GAME: (Game, UserGame, 'igdb_slug'),
    TYPE_MOVIE: (Movie, UserMovie, 'tmdb_id'),
    TYPE_SHOW: (Show, UserShow, 'tmdb_id'),
}


def find_title(kind, key):
    model, _, field = TITLE_MODELS[kind]
    if kind == TYPE_GAME:
        if len(key) > 200:
            raise ValidationError('Некорректный идентификатор игры.')
        fields = ('igdb_name', 'hltb_name')
    else:
        if not key.isdecimal() or len(key) > 10 or not 0 < int(key) <= 2147483647:
            raise ValidationError('Некорректный идентификатор TMDB.')
        fields = ('tmdb_name', 'tmdb_name_en', 'tmdb_original_name', 'tmdb_original_language')
    return model.objects.only(field, *fields).filter(**{field: key}).first()


def ensure_title(kind, key):
    item = find_title(kind, key)
    if item is not None:
        return item
    # Import only on the first write, before taking tracking or collection locks.
    try:
        if kind == TYPE_GAME:
            return async_to_sync(game_catalog.get_or_create_game)(key)
        if kind == TYPE_MOVIE:
            return movie_catalog.get_movie_for_detail(int(key))[0]
        return show_catalog.get_show_for_detail(int(key))[0]
    except (game_catalog.GameNotFoundError, movie_catalog.MovieNotFoundError, show_catalog.ShowNotFoundError) as error:
        raise NotFound('Тайтл не найден.') from error
    except (game_catalog.IgdbUnavailableError, ExternalIntegrationError) as error:
        raise CatalogUnavailable() from error


@method_decorator(never_cache, name='dispatch')
class TitleContextView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request, kind, key):
        item = find_title(kind, key)
        _, tracking, _ = TITLE_MODELS[kind]
        entry = None
        if item is not None:
            entry = tracking.objects.filter(user=request.user, **{kind: item}).only('status', 'score').first()
        return Response({
            'name': str(item) if item else None,
            'status': entry.get_status_display() if entry else tracking().get_status_display(),
            'score': entry.score if entry else 0,
            'collections': list(get_collection_choices(request.user, item)),
        })

    def put(self, request, kind, key):
        _, tracking, _ = TITLE_MODELS[kind]
        change = TrackingChange(data=request.data, context={'choices': tracking.STATUS_CHOICES})
        change.is_valid(raise_exception=True)
        item = ensure_title(kind, key)
        data = change.validated_data
        try:
            if kind == TYPE_GAME:
                result = async_to_sync(game_tracking.update_user_game)(request.user, item.igdb_slug, data)
            elif kind == TYPE_MOVIE:
                result = movie_tracking.update_user_movie(request.user, item.tmdb_id, data)
            else:
                result = show_tracking.update_user_show(request.user, item.tmdb_id, data)
        except (game_tracking.GameNotFoundError, movie_tracking.MovieNotFoundError, show_tracking.ShowNotFoundError) as error:
            raise NotFound('Тайтл не найден.') from error
        return Response(with_activity_background(request, result))

    def post(self, request, kind, key):
        change = CollectionChange(data=request.data)
        change.is_valid(raise_exception=True)
        data = change.validated_data
        collection = get_object_or_404(Collection, pk=data['collection_id'], author=request.user)
        try:
            if data['action'] == 'add_item':
                item = ensure_title(kind, key)
                return Response({'added': add_collection_item(collection, kind, item.pk)})
            item = find_title(kind, key)
            if item is None:
                raise NotFound('Тайтл не найден.')
            remove_collection_item(collection, kind, item.pk)
            return Response({'removed': True})
        except CollectionItemNotFoundError as error:
            raise NotFound(str(error)) from error
        except CollectionInputError as error:
            raise ValidationError({'error': str(error)}) from error
