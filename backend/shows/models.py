from django.core.validators import MinValueValidator, MaxValueValidator
from django.db import models
from django.db.models import UniqueConstraint, Deferrable
from django.utils import timezone

from movies.models import Genre
from people.models import Person
from users.models import UserScore, UserLogAbstract
from utils.functions import resolve_display_name


class Show(models.Model):
    TMDB_STATUS_ENDED = 'Ended'
    TMDB_STATUS_RETURNING_SERIES = 'Returning Series'
    TMDB_STATUS_PILOT = 'Pilot'
    TMDB_STATUS_CANCELED = 'Canceled'
    TMDB_STATUS_IN_PRODUCTION = 'In Production'
    TMDB_STATUS_PLANNED = 'Planned'

    TMDB_STATUS_CHOICES = (
        (TMDB_STATUS_ENDED, 'Завершился'),
        (TMDB_STATUS_RETURNING_SERIES, 'Продолжается'),
        (TMDB_STATUS_PILOT, 'Пилот'),
        (TMDB_STATUS_CANCELED, 'Отменен'),
        (TMDB_STATUS_IN_PRODUCTION, 'В производстве'),
        (TMDB_STATUS_PLANNED, 'Планируется')
    )

    imdb_id = models.CharField(max_length=20, blank=True)
    tmdb_id = models.IntegerField(unique=True)
    tmdb_original_name = models.CharField(max_length=200)
    tmdb_name = models.CharField(max_length=200)
    tmdb_name_en = models.CharField(max_length=200, blank=True, default='')
    tmdb_original_language = models.CharField(max_length=12, blank=True, default='')
    tmdb_episode_runtime = models.IntegerField()
    tmdb_backdrop_path = models.CharField(max_length=200, blank=True)
    tmdb_poster_path = models.CharField(max_length=200, blank=True)
    tmdb_release_date = models.DateField(null=True)
    tmdb_status = models.CharField(max_length=30, blank=True, choices=TMDB_STATUS_CHOICES)
    tmdb_number_of_episodes = models.IntegerField(default=0)
    tmdb_number_of_seasons = models.IntegerField(default=0)
    tmdb_season_numbers = models.JSONField(default=list, blank=True)
    tmdb_last_air_date = models.DateField(null=True)
    tmdb_overview = models.TextField(blank=True)
    tmdb_overview_en = models.TextField(blank=True, default='')
    tmdb_score = models.IntegerField(null=True)
    tmdb_production_companies = models.TextField(blank=True)
    tmdb_last_update = models.DateTimeField(null=True)
    videos = models.ManyToManyField('videos.Video', through='ShowVideo', related_name='shows')

    @property
    def display_name(self):
        return resolve_display_name(
            self.tmdb_name,
            self.tmdb_original_name,
            self.tmdb_name_en,
            self.tmdb_original_language,
        )

    def __str__(self):
        return self.display_name or f'Show #{self.tmdb_id}'

    class Meta:
        verbose_name = 'сериал'
        verbose_name_plural = 'сериалы'


class ShowStatusChange(models.Model):
    show = models.ForeignKey(Show, on_delete=models.CASCADE)
    old_status = models.CharField(max_length=30, choices=Show.TMDB_STATUS_CHOICES)
    new_status = models.CharField(max_length=30, choices=Show.TMDB_STATUS_CHOICES)
    detected_at = models.DateTimeField(default=timezone.now)
    emailed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = (
            models.Index(fields=('emailed_at', 'detected_at'), name='show_status_email_idx'),
        )
        ordering = ('detected_at', 'id')
        verbose_name = 'изменение статуса сериала'
        verbose_name_plural = 'изменения статуса сериалов'

    def __str__(self):
        return f'{self.show}: {self.old_status} → {self.new_status}'


class ShowChangesSyncState(models.Model):
    source = models.CharField(max_length=20, primary_key=True)
    last_successful_date = models.DateField(null=True, blank=True)

    class Meta:
        verbose_name = 'состояние синхронизации изменений сериалов'
        verbose_name_plural = 'состояния синхронизации изменений сериалов'


class Season(models.Model):
    tmdb_id = models.IntegerField(unique=True)
    tmdb_season_number = models.IntegerField()
    tmdb_name = models.CharField(max_length=200)
    tmdb_show = models.ForeignKey(Show, on_delete=models.CASCADE)
    tmdb_overview = models.TextField(blank=True)
    tmdb_poster_path = models.CharField(max_length=200, blank=True)
    tmdb_air_date = models.DateField(null=True)
    tmdb_last_update = models.DateTimeField(null=True)
    tmdb_credits_last_update = models.DateTimeField(null=True)
    videos = models.ManyToManyField('videos.Video', through='SeasonVideo', related_name='seasons')

    class Meta:
        unique_together = (("tmdb_season_number", "tmdb_show"),)
        verbose_name = 'сезон'
        verbose_name_plural = 'сезоны'

    def __str__(self):
        season_name = self.tmdb_name or f'Season {self.tmdb_season_number}'
        return f'{self.tmdb_show} — {season_name}'


class Episode(models.Model):
    tmdb_id = models.IntegerField(unique=True)
    tmdb_episode_number = models.IntegerField()
    tmdb_season = models.ForeignKey(Season, on_delete=models.CASCADE)
    tmdb_name = models.CharField(max_length=200)
    tmdb_release_date = models.DateField(null=True)
    tmdb_runtime = models.IntegerField(default=0)
    tmdb_overview = models.TextField(blank=True)
    tmdb_score = models.IntegerField(null=True)
    tmdb_still_path = models.CharField(max_length=200, blank=True)
    tmdb_last_update = models.DateTimeField(null=True)
    tmdb_credits_last_update = models.DateTimeField(null=True)
    videos = models.ManyToManyField('videos.Video', through='EpisodeVideo', related_name='episodes')

    class Meta:
        verbose_name = 'серия'
        verbose_name_plural = 'серии'
        constraints = (
            UniqueConstraint(
                name='unique_season_episode_number',
                fields=('tmdb_season', 'tmdb_episode_number'),
                deferrable=Deferrable.DEFERRED,
            ),
        )

    def __str__(self):
        return (
            f'{self.tmdb_season.tmdb_show} — '
            f'S{self.tmdb_season.tmdb_season_number}E{self.tmdb_episode_number} {self.tmdb_name}'
        )


class ShowVideo(models.Model):
    show = models.ForeignKey(Show, on_delete=models.CASCADE)
    video = models.ForeignKey('videos.Video', on_delete=models.CASCADE)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        unique_together = (('show', 'video'),)
        ordering = ('sort_order', 'id')
        verbose_name = 'видео сериала'
        verbose_name_plural = 'видео сериалов'


class SeasonVideo(models.Model):
    season = models.ForeignKey(Season, on_delete=models.CASCADE)
    video = models.ForeignKey('videos.Video', on_delete=models.CASCADE)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        unique_together = (('season', 'video'),)
        ordering = ('sort_order', 'id')
        verbose_name = 'видео сезона'
        verbose_name_plural = 'видео сезонов'


class EpisodeVideo(models.Model):
    episode = models.ForeignKey(Episode, on_delete=models.CASCADE)
    video = models.ForeignKey('videos.Video', on_delete=models.CASCADE)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        unique_together = (('episode', 'video'),)
        ordering = ('sort_order', 'id')
        verbose_name = 'видео серии'
        verbose_name_plural = 'видео серий'


class UserShow(UserScore):
    STATUS_WATCHED = 'watched'
    STATUS_STOPPED = 'stopped'
    STATUS_GOING = 'going'
    STATUS_NOT_WATCHED = 'not watched'
    STATUS_WATCHING = 'watching'

    STATUS_CHOICES = (
        (STATUS_WATCHED, 'Посмотрел'),
        (STATUS_STOPPED, 'Дропнул'),
        (STATUS_GOING, 'Буду смотреть'),
        (STATUS_NOT_WATCHED, 'Не смотрел'),
        (STATUS_WATCHING, 'Смотрю')
    )

    show = models.ForeignKey(Show, on_delete=models.PROTECT)
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default=STATUS_NOT_WATCHED)
    updated_at = models.DateTimeField(null=False, default=timezone.now)

    class Meta:
        unique_together = (("user", "show"),)
        indexes = (
            models.Index(fields=('user', 'status'), name='ushow_user_status_idx'),
            models.Index(fields=('user', '-updated_at'), name='ushow_user_updated_idx'),
        )
        constraints = (
            models.CheckConstraint(
                condition=models.Q(score__gte=0, score__lte=10),
                name='user_show_score_between_0_and_10',
            ),
        )
        verbose_name = 'сериал пользователя'
        verbose_name_plural = 'сериалы пользователей'


class UserSeason(UserScore):
    season = models.ForeignKey(Season, on_delete=models.PROTECT)

    class Meta:
        unique_together = (("user", "season"),)
        constraints = (
            models.CheckConstraint(
                condition=models.Q(score__gte=0, score__lte=10),
                name='user_season_score_between_0_and_10',
            ),
        )
        verbose_name = 'сезон пользователя'
        verbose_name_plural = 'сезоны пользователей'


class UserEpisode(UserScore):
    episode = models.ForeignKey(Episode, on_delete=models.PROTECT)
    score = models.IntegerField(validators=[MinValueValidator(-1), MaxValueValidator(10)], default=-1)

    class Meta:
        unique_together = (("user", "episode"),)
        indexes = (
            models.Index(fields=('user', 'score'), name='uepisode_user_score_idx'),
        )
        constraints = (
            models.CheckConstraint(
                condition=models.Q(score__gte=-1, score__lte=10),
                name='user_episode_score_between_minus_1_and_10',
            ),
        )
        verbose_name = 'серия пользователя'
        verbose_name_plural = 'серии пользователей'


class ShowLog(UserLogAbstract):
    ACTION_TYPE_EPISODES = 'episodes'
    ACTION_TYPE_ACTOR_LIKE = 'actor_like'
    ACTION_TYPE_CHOICES = UserLogAbstract.ACTION_TYPE_CHOICES + (
        (ACTION_TYPE_EPISODES, 'Episodes changed'),
        (ACTION_TYPE_ACTOR_LIKE, 'Actor performance like changed'),
    )
    action_type = models.CharField(max_length=30, choices=ACTION_TYPE_CHOICES)

    show = models.ForeignKey(Show, on_delete=models.PROTECT)

    class Meta:
        indexes = (
            models.Index(fields=('user', '-created'), name='shlog_user_created_idx'),
            models.Index(
                fields=('user', 'action_type', '-created'),
                name='shlog_user_type_created_idx',
            ),
        )
        verbose_name = 'лог сериала'
        verbose_name_plural = 'логи сериалов'


class SeasonLog(UserLogAbstract):
    season = models.ForeignKey(Season, on_delete=models.PROTECT)

    class Meta:
        indexes = (
            models.Index(fields=('user', '-created'), name='selog_user_created_idx'),
        )
        verbose_name = 'лог сезона'
        verbose_name_plural = 'логи сезонов'


class EpisodeLog(UserLogAbstract):
    episode = models.ForeignKey(Episode, on_delete=models.PROTECT)

    class Meta:
        indexes = (
            models.Index(fields=('user', '-created'), name='eplog_user_created_idx'),
            models.Index(
                fields=('user', 'action_type', '-created'),
                name='eplog_user_type_created_idx',
            ),
        )
        verbose_name = 'лог серии'
        verbose_name_plural = 'логи серий'


class ShowGenre(models.Model):
    show = models.ForeignKey(Show, on_delete=models.CASCADE)
    genre = models.ForeignKey(Genre, on_delete=models.CASCADE)

    class Meta:
        unique_together = (("show", "genre"),)


class ShowPerson(models.Model):
    ROLE_ACTOR = 'actor'
    ROLE_DIRECTOR = 'director'
    ROLE_CREATOR = 'creator'
    ROLE_CHOICES = (
        (ROLE_ACTOR, 'Actor'),
        (ROLE_DIRECTOR, 'Director'),
        (ROLE_CREATOR, 'Creator'),
    )

    show = models.ForeignKey(Show, on_delete=models.CASCADE)
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    character = models.CharField(max_length=500, blank=True)
    episode_count = models.PositiveIntegerField(default=0)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        unique_together = (("show", "person", "role"),)


class ShowActorLike(models.Model):
    # A cast refresh can replace ShowPerson rows. The like belongs to the whole series.
    user = models.ForeignKey('users.User', on_delete=models.CASCADE)
    show = models.ForeignKey(Show, on_delete=models.CASCADE)
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    activity_item = models.ForeignKey('users.ActivityItem', null=True, on_delete=models.SET_NULL)

    class Meta:
        constraints = (
            UniqueConstraint(fields=('user', 'person', 'show'), name='unique_show_actor_like'),
        )


class SeasonPerson(models.Model):
    ROLE_ACTOR = 'actor'
    ROLE_DIRECTOR = 'director'
    ROLE_CHOICES = (
        (ROLE_ACTOR, 'Actor'),
        (ROLE_DIRECTOR, 'Director'),
    )

    season = models.ForeignKey(Season, on_delete=models.CASCADE)
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    character = models.CharField(max_length=500, blank=True)
    episode_count = models.PositiveIntegerField(default=0)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        unique_together = (("season", "person", "role"),)


class EpisodePerson(models.Model):
    ROLE_ACTOR = 'actor'
    ROLE_DIRECTOR = 'director'
    ROLE_CHOICES = (
        (ROLE_ACTOR, 'Actor'),
        (ROLE_DIRECTOR, 'Director'),
    )

    episode = models.ForeignKey(Episode, on_delete=models.CASCADE)
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    character = models.CharField(max_length=500, blank=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        unique_together = (("episode", "person", "role"),)
