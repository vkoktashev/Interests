from django.contrib.auth.base_user import AbstractBaseUser
from django.contrib.auth.models import PermissionsMixin
from django.contrib.auth.validators import UnicodeUsernameValidator
from django.contrib.contenttypes.fields import GenericForeignKey, GenericRelation
from django.contrib.contenttypes.models import ContentType
from django.core.validators import MinValueValidator, MaxValueValidator
from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from utils.constants import USER_EMAIL_EXISTS, USER_USERNAME_EXISTS
from .managers import UserManager


class User(AbstractBaseUser, PermissionsMixin):
    username_validator = UnicodeUsernameValidator()

    PRIVACY_NOBODY = 'nobody'
    PRIVACY_ALL = 'all'
    PRIVACY_FOLLOWED = 'followed'
    GENDER_MALE = 'male'
    GENDER_FEMALE = 'female'

    PRIVACY_CHOICES = (
        (PRIVACY_NOBODY, 'Никто'),
        (PRIVACY_ALL, 'Все'),
        (PRIVACY_FOLLOWED, 'Друзья'),
    )
    GENDER_CHOICES = (
        (GENDER_MALE, 'Мужской'),
        (GENDER_FEMALE, 'Женский'),
    )

    STEAM_ACCOUNT_REGION_RU = 'ru'
    STEAM_ACCOUNT_REGION_KZ = 'kz'

    STEAM_ACCOUNT_REGION_CHOICES = (
        (STEAM_ACCOUNT_REGION_RU, 'Россия'),
        (STEAM_ACCOUNT_REGION_KZ, 'Казахстан'),
    )

    username = models.CharField(
        _('username'),
        max_length=150,
        unique=True,
        validators=[username_validator],
        error_messages={
            'unique': _(USER_USERNAME_EXISTS),
        },
    )
    email = models.EmailField(_('email address'), unique=True, error_messages={
        'unique': _(USER_EMAIL_EXISTS),
    }, )
    is_active = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)
    is_staff = models.BooleanField(_('staff status'), default=False)
    last_activity = models.DateTimeField(default=timezone.now)
    receive_games_releases = models.BooleanField(default=False)
    receive_movies_releases = models.BooleanField(default=False)
    receive_movies_digital_releases = models.BooleanField(default=False)
    receive_episodes_releases = models.BooleanField(default=False)
    receive_people_releases = models.BooleanField(default=False)
    receive_show_status_changes = models.BooleanField(default=False)
    notify_by_email = models.BooleanField(default=True)
    notify_by_telegram = models.BooleanField(default=False)
    telegram_chat_id = models.BigIntegerField(null=True, blank=True, unique=True)
    telegram_username = models.CharField(max_length=64, null=True, blank=True)
    backdrop_path = models.CharField(max_length=500, null=True)
    background_mode = models.CharField(
        max_length=12, default='none',
        choices=(('none', 'Без фона'), ('activity', 'Последняя активность'), ('manual', 'По выбору')),
    )
    privacy = models.CharField(max_length=50, choices=PRIVACY_CHOICES, default=PRIVACY_ALL)
    gender = models.CharField(max_length=16, choices=GENDER_CHOICES, default=GENDER_MALE)
    google_sub = models.CharField(max_length=255, null=True, blank=True, unique=True)
    google_email = models.EmailField(null=True, blank=True)
    use_image_proxy = models.BooleanField(default=True)
    compact_feed = models.BooleanField(default=False)
    friends_feed_seen_at = models.DateTimeField(default=timezone.now, editable=False)
    steam_account_region = models.CharField(
        max_length=8,
        choices=STEAM_ACCOUNT_REGION_CHOICES,
        default=STEAM_ACCOUNT_REGION_RU,
    )

    USERNAME_FIELD = 'username'
    REQUIRED_FIELDS = []

    objects = UserManager()

    @property
    def can_manage_system_collections(self):
        return self.is_active and (self.is_staff or self.is_superuser)

    def __str__(self):
        return self.username

    class Meta:
        constraints = (
            models.UniqueConstraint(
                Lower('username'),
                name='unique_user_username_case_insensitive',
            ),
            models.UniqueConstraint(
                Lower('email'),
                name='unique_user_email_case_insensitive',
            ),
        )
        verbose_name = 'пользователь'
        verbose_name_plural = 'пользователи'


class UserScore(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    score = models.IntegerField(validators=[MinValueValidator(0), MaxValueValidator(10)], default=0)
    review = models.CharField(max_length=3000, blank=True)

    class Meta:
        abstract = True


class UserLogAbstract(models.Model):
    ACTION_TYPE_SCORE = 'score'
    ACTION_TYPE_REVIEW = 'review'
    ACTION_TYPE_STATUS = 'status'
    ACTION_TYPE_TIME = 'spent_time'

    ACTION_TYPE_CHOICES = (
        (ACTION_TYPE_SCORE, 'Score changed'),
        (ACTION_TYPE_REVIEW, 'Review changed'),
        (ACTION_TYPE_STATUS, 'Status changed'),
        (ACTION_TYPE_TIME, 'Spent time changed'),
    )

    user = models.ForeignKey(User, on_delete=models.CASCADE)
    created = models.DateTimeField(default=timezone.now)
    action_result = models.CharField(max_length=3000)
    action_type = models.CharField(max_length=30, choices=ACTION_TYPE_CHOICES)
    reactions = GenericRelation('users.LogReaction')

    class Meta:
        abstract = True


class UserLog(models.Model):
    ACTION_TYPE_FOLLOW = 'is_following'

    ACTION_TYPE_CHOICES = (
        (ACTION_TYPE_FOLLOW, 'Follow status changed'),
    )

    user = models.ForeignKey(User, on_delete=models.CASCADE)
    created = models.DateTimeField(default=timezone.now)
    action_result = models.CharField(max_length=300)
    action_type = models.CharField(max_length=30, choices=ACTION_TYPE_CHOICES)
    followed_user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='followed_user')
    reactions = GenericRelation('users.LogReaction')

    class Meta:
        indexes = (
            models.Index(fields=('user', '-created'), name='ulog_user_created_idx'),
        )
        verbose_name = 'лог подписки'
        verbose_name_plural = 'логи подписок'


class LogReaction(models.Model):
    EMOJI_CHOICES = (
        ('👍', 'Нравится'),
        ('❤️', 'Любовь'),
        ('🤤', 'Пускаю слюни'),
        ('🔥', 'Огонь'),
        ('😂', 'Смешно'),
        ('😮', 'Удивление'),
        ('😱', 'Жуть'),
        ('😢', 'Грусть'),
        ('🥹', 'Мило'),
        ('👏', 'Аплодисменты'),
        ('🤔', 'Задумался'),
        ('🥱', 'Скучно'),
        ('💩', 'Какашка'),
        ('🤮', 'Тошнит'),
    )

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='log_reactions')
    content_type = models.ForeignKey(ContentType, on_delete=models.CASCADE)
    object_id = models.PositiveBigIntegerField()
    content_object = GenericForeignKey()
    emoji = models.CharField(max_length=8, choices=EMOJI_CHOICES)
    reacted_at = models.DateTimeField(default=timezone.now, null=True, blank=True)

    class Meta:
        constraints = (
            models.UniqueConstraint(
                fields=('content_type', 'object_id', 'user'),
                name='unique_user_log_reaction',
            ),
            models.CheckConstraint(
                condition=models.Q(emoji__in=('👍', '❤️', '🤤', '🔥', '😂', '😮', '😱', '😢', '🥹', '👏', '🤔', '🥱', '💩', '🤮')),
                name='valid_log_reaction_emoji',
            ),
        )
        verbose_name = 'реакция на лог'
        verbose_name_plural = 'реакции на логи'


class UserFollow(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='user')
    followed_user = models.ForeignKey(User, on_delete=models.CASCADE)
    is_following = models.BooleanField(default=True)

    class Meta:
        unique_together = (("user", "followed_user"),)
        indexes = (
            models.Index(fields=('user', 'is_following'), name='ufollow_user_active_idx'),
        )
        constraints = (
            models.CheckConstraint(
                condition=~models.Q(user=models.F('followed_user')),
                name='prevent_user_self_follow',
            ),
        )
        verbose_name = 'подписка'
        verbose_name_plural = 'подписки'


class UserPasswordToken(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    reset_token = models.CharField(max_length=500, unique=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name = 'токен сброса пароля'
        verbose_name_plural = 'токены сброса пароля'


class ActivityEvent(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    target_type = models.CharField(max_length=16)
    kind = models.CharField(max_length=24)
    created_at = models.DateTimeField()
    updated_at = models.DateTimeField()
    hidden = models.BooleanField(default=False)
    reactions = GenericRelation('users.LogReaction')

    class Meta:
        indexes = (
            models.Index(fields=('user', '-updated_at', '-id'), name='activity_feed_idx'),
            models.Index(fields=('user', 'target_type', '-created_at'), name='activity_merge_idx'),
        )


class ActivityItem(models.Model):
    """One target in a card. Target and log IDs are local to the event's target_type."""
    event = models.ForeignKey(ActivityEvent, related_name='items', on_delete=models.CASCADE)
    target_id = models.PositiveBigIntegerField()
    changes = models.JSONField()
    source_ids = models.JSONField()

    class Meta:
        constraints = (
            models.UniqueConstraint(fields=('event', 'target_id'), name='activity_unique_target'),
        )
