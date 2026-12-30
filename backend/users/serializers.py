from adrf.fields import SerializerMethodField
from adrf.serializers import ModelSerializer
from django.contrib.auth.hashers import make_password
from django.contrib.auth.password_validation import validate_password
from django.db.models import Q
from django.utils.translation import gettext_lazy as _
from rest_framework import serializers
from rest_framework_simplejwt.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer, TokenRefreshSerializer

from games.models import Game
from movies.models import Movie
from shows.models import Show
from users.services.profile_background import profile_background_url, selected_background
from users.models import LogReaction, User, UserFollow, UserLog
from utils.constants import USER_USERNAME_EXISTS, USER_EMAIL_EXISTS, USERNAME_CONTAINS_ILLEGAL_CHARACTERS, \
    WRONG_BACKDROP_PATH, TYPE_USER
from utils.serializers import ChoicesField


class LogReactionSerializer(serializers.Serializer):
    type = serializers.CharField(max_length=20)
    id = serializers.IntegerField(min_value=1)
    emoji = serializers.ChoiceField(choices=LogReaction.EMOJI_CHOICES, allow_null=True)


class LogReactionUsersSerializer(LogReactionSerializer):
    emoji = serializers.ChoiceField(choices=LogReaction.EMOJI_CHOICES)
    page = serializers.IntegerField(min_value=1, default=1)


class UserSerializer(ModelSerializer):
    gender = serializers.ChoiceField(choices=User.GENDER_CHOICES, required=False)

    @staticmethod
    def validate_email(value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(USER_EMAIL_EXISTS)
        return value

    @staticmethod
    def validate_username(value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError(USER_USERNAME_EXISTS)
        if '@' in value:
            raise serializers.ValidationError(USERNAME_CONTAINS_ILLEGAL_CHARACTERS)
        return value

    @staticmethod
    def validate_password(value):
        validate_password(value)
        return value

    def create(self, validated_data):
        validated_data['password'] = make_password(validated_data.get('password'))
        return super(UserSerializer, self).create(validated_data)

    def update(self, instance, validated_data):
        validated_data['password'] = make_password(validated_data.get('password'))
        return super(UserSerializer, self).update(instance, validated_data)

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'password', 'gender')
        extra_kwargs = {
            'password': {'write_only': True},
            'email': {'write_only': True},
        }


class UserFollowSerializer(ModelSerializer):
    def validate_followed_user(self, value):
        if value.pk == self.initial_data['user']:
            raise serializers.ValidationError('You can\'t follow yourself')

        return value

    class Meta:
        model = UserFollow
        exclude = ('id',)
        extra_kwargs = {
            'is_following': {'required': True},
            'user': {'write_only': True}
        }


class FollowedUserSerializer(ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'gender')
        read_only_fields = ('id', 'username', 'gender')


class UserLogSerializer(ModelSerializer):
    user = SerializerMethodField('get_username')
    user_id = SerializerMethodField('get_user_id')
    user_gender = SerializerMethodField('get_user_gender')
    type = SerializerMethodField('get_type')
    target = SerializerMethodField('get_target')
    target_id = SerializerMethodField('get_target_id')

    @staticmethod
    def get_username(user_log):
        return user_log.user.username

    @staticmethod
    def get_user_id(user_log):
        return user_log.user.id

    @staticmethod
    def get_user_gender(user_log):
        return user_log.user.gender

    @staticmethod
    def get_type(user_log):
        return TYPE_USER

    @staticmethod
    def get_target(user_log):
        return user_log.followed_user.username

    @staticmethod
    def get_target_id(user_log):
        return user_log.followed_user.id

    class Meta:
        model = UserLog
        exclude = ('followed_user',)


class BackgroundSourceSerializer(serializers.Serializer):
    type = serializers.ChoiceField(choices=('movie', 'show', 'game', 'screenshot'))
    object_id = serializers.IntegerField(min_value=1, max_value=2 ** 63 - 1)


class SettingsSerializer(ModelSerializer):
    background_source = BackgroundSourceSerializer(write_only=True, required=False)

    def validate(self, attrs):
        source = attrs.pop('background_source', None)
        if source:
            path = selected_background(source['type'], source['object_id'])
            if not path:
                raise serializers.ValidationError({'background_source': WRONG_BACKDROP_PATH})
            attrs.update(background_mode='manual', backdrop_path=path)
        return attrs

    privacy = ChoicesField(choices=User.PRIVACY_CHOICES, required=False)
    gender = serializers.ChoiceField(choices=User.GENDER_CHOICES, required=False)
    steam_account_region = ChoicesField(choices=User.STEAM_ACCOUNT_REGION_CHOICES, required=False)

    def validate_backdrop_path(self, value):
        if not value:
            return value
        if self.instance and self.instance.backdrop_path == value:
            return value
        if not (Game.objects.filter(Q(igdb_cover_url=value)).exists() or
                Movie.objects.filter(tmdb_backdrop_path=value).exists() or
                Show.objects.filter(tmdb_backdrop_path=value).exists()):
            raise serializers.ValidationError(WRONG_BACKDROP_PATH)
        return value

    class Meta:
        model = User
        fields = ('email', 'receive_games_releases', 'receive_movies_releases', 'receive_movies_digital_releases',
                  'receive_episodes_releases', 'receive_people_releases', 'receive_show_status_changes',
                  'notify_by_email', 'notify_by_telegram', 'backdrop_path', 'privacy', 'gender', 'use_image_proxy', 'compact_feed',
                  'steam_account_region', 'background_mode', 'background_source')
        read_only_fields = ('email',)


class UserInfoSerializer(ModelSerializer):
    backdrop_path = SerializerMethodField()

    def get_backdrop_path(self, user):
        return profile_background_url(self.context.get('request'), user)

    class Meta:
        model = User
        fields = ('id', 'username', 'gender', 'last_activity', 'backdrop_path')


class CurrentUserInfoSerializer(UserInfoSerializer):
    permissions = SerializerMethodField('get_permissions')

    @staticmethod
    def get_permissions(user):
        return sorted(user.get_all_permissions())

    class Meta(UserInfoSerializer.Meta):
        fields = UserInfoSerializer.Meta.fields + ('email', 'permissions', 'is_staff', 'can_manage_system_collections')


class MyTokenObtainPairSerializer(TokenObtainPairSerializer):
    default_error_messages = {
        'no_active_account': _('Неверный логин или пароль.')
    }

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)

        token['username'] = user.username
        token['email'] = user.email
        token['gender'] = user.gender

        return token


class MyTokenRefreshSerializer(TokenRefreshSerializer):
    def to_internal_value(self, data):
        if isinstance(data, dict) and 'refreshToken' in data:
            data = data.copy()
            data['refresh'] = data['refreshToken']
        return super().to_internal_value(data)

    def validate(self, attrs):
        try:
            data = super().validate(attrs)
        except User.DoesNotExist as error:
            raise AuthenticationFailed(_('User not found'), code='user_not_found') from error

        result = {"accessToken": data["access"]}
        if "refresh" in data:
            result["refreshToken"] = data["refresh"]

        return result
