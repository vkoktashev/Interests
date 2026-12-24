from rest_framework import serializers

from movies.models import Movie, MovieLog, MoviePerson, UserMovie
from proxy.functions import get_proxy_url
from users.serializers import FollowedUserSerializer
from utils.constants import TYPE_MOVIE
from utils.serializers import ChoicesField


class MoviePersonLikeSerializer(serializers.Serializer):
    person_id = serializers.IntegerField(min_value=1)
    liked = serializers.BooleanField()


class UserMovieReadSerializer(serializers.ModelSerializer):
    status = ChoicesField(choices=UserMovie.STATUS_CHOICES, required=False)
    movie = serializers.SerializerMethodField('get_movie')

    def get_movie(self, user_movie):
        return MovieSerializer(user_movie.movie, context={'request': self.context.get("request")}).data

    class Meta:
        model = UserMovie
        exclude = ('id', 'updated_at')
        extra_kwargs = {
            'user': {'write_only': True},
            'movie': {'write_only': True}
        }


class UserMovieWriteSerializer(serializers.ModelSerializer):
    status = ChoicesField(choices=UserMovie.STATUS_CHOICES, required=False)

    def validate(self, attrs):
        current_status = self.instance.status if self.instance is not None else UserMovie.STATUS_NOT_WATCHED
        status = attrs.get('status', current_status)
        current_watch_count = self.instance.watch_count if self.instance is not None else 0
        watch_count = attrs.get('watch_count', current_watch_count)

        if status == UserMovie.STATUS_WATCHED and watch_count == 0:
            attrs['watch_count'] = 1

        return attrs

    class Meta:
        model = UserMovie
        exclude = ('id', 'updated_at')
        extra_kwargs = {
            'user': {'write_only': True},
            'movie': {'write_only': True}
        }


class FollowedUserMovieSerializer(UserMovieReadSerializer):
    user = FollowedUserSerializer()
    movie = None
    last_updated = serializers.DateTimeField(source='updated_at', read_only=True)

    actor_likes = serializers.SerializerMethodField()
    director_likes = serializers.SerializerMethodField()

    def get_actor_likes(self, obj):
        return self.context.get('likes', {}).get((obj.user_id, MoviePerson.ROLE_ACTOR))

    def get_director_likes(self, obj):
        return self.context.get('likes', {}).get((obj.user_id, MoviePerson.ROLE_DIRECTOR))

    class Meta:
        model = UserMovie
        exclude = ('id', 'movie', 'updated_at')
        depth = 1


class MovieLogSerializer(serializers.ModelSerializer):
    user = serializers.SerializerMethodField('get_username')
    user_id = serializers.SerializerMethodField('get_user_id')
    user_gender = serializers.SerializerMethodField('get_user_gender')
    type = serializers.SerializerMethodField('get_type')
    target = serializers.SerializerMethodField('get_target')
    target_id = serializers.SerializerMethodField('get_target_id')

    @staticmethod
    def get_username(movie_log):
        return movie_log.user.username

    @staticmethod
    def get_user_id(movie_log):
        return movie_log.user.id

    @staticmethod
    def get_user_gender(movie_log):
        return movie_log.user.gender

    @staticmethod
    def get_type(movie_log):
        return TYPE_MOVIE

    @staticmethod
    def get_target(movie_log):
        return movie_log.movie.display_name

    @staticmethod
    def get_target_id(movie_log):
        return movie_log.movie.tmdb_id

    class Meta:
        model = MovieLog
        exclude = ('movie',)


class MovieSerializer(serializers.ModelSerializer):
    object_id = serializers.ReadOnlyField(source='pk')
    tmdb_name = serializers.SerializerMethodField('get_tmdb_name')
    tmdb_backdrop_path = serializers.SerializerMethodField('get_backdrop_path')
    tmdb_poster_path = serializers.SerializerMethodField('get_poster_path')

    @staticmethod
    def get_tmdb_name(movie):
        return movie.display_name

    def get_backdrop_path(self, show):
        if self.context.get('request'):
            return get_proxy_url(self.context.get('request'), show.tmdb_backdrop_path)
        else:
            return show.tmdb_backdrop_path

    def get_poster_path(self, show):
        if self.context.get('request'):
            return get_proxy_url(self.context.get('request'), show.tmdb_poster_path)
        else:
            return show.tmdb_poster_path

    class Meta:
        model = Movie
        fields = (
            'object_id',
            'imdb_id',
            'tmdb_id',
            'tmdb_original_name',
            'tmdb_name',
            'tmdb_runtime',
            'tmdb_release_date',
            'tmdb_digital_release_date',
            'tmdb_backdrop_path',
            'tmdb_poster_path',
        )


class TypedMovieSerializer(MovieSerializer):
    type = serializers.SerializerMethodField('get_type')

    @staticmethod
    def get_type(movie):
        return TYPE_MOVIE

    class Meta(MovieSerializer.Meta):
        fields = MovieSerializer.Meta.fields + ('type',)
