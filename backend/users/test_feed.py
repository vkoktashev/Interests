from types import SimpleNamespace

from django.test import TestCase
from django.utils.dateparse import parse_datetime
from rest_framework.test import APIClient

from movies.models import Movie, MovieLog, MoviePerson, MoviePersonLike
from movies.services.tracking import _save_person_like
from people.models import Person
from shows.models import Episode, EpisodeLog, Season, Show, ShowLog
from users.models import ActivityEvent, LogReaction, User, UserFollow
from users.services.activity import record_activity
from users.services.logs import LogNotFoundError, delete_user_log, get_logs


class FeedTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(username='owner', email='owner@example.com', password='pw')
        cls.friend = User.objects.create_user(username='friend', email='friend@example.com', password='pw')
        cls.movies = []
        for number, name in enumerate(('Interstellar', 'Dune', 'Arrival'), start=1):
            movie = Movie.objects.create(tmdb_id=number, tmdb_name=name, tmdb_original_name=name, tmdb_runtime=120)
            person = Person.objects.create(tmdb_id=number, name='Director ' + name)
            MoviePerson.objects.create(movie=movie, person=person, role='director')
            cls.movies.append(movie)
        cls.show = Show.objects.create(tmdb_id=10, tmdb_name='Series', tmdb_episode_runtime=40)
        cls.season = Season.objects.create(tmdb_id=11, tmdb_season_number=1, tmdb_show=cls.show)
        cls.episodes = [Episode.objects.create(tmdb_id=i, tmdb_season=cls.season, tmdb_episode_number=i)
                        for i in range(1, 4)]

    def feed(self, compact=False, actions=(), viewer=None):
        request = SimpleNamespace(user=viewer or self.user, GET={'feed': 'compact' if compact else 'auto'})
        rows, count = get_logs([self.user], 50, 1, '', ['movie', 'game', 'show', 'user', 'person'],
                               request=request, actions=actions)
        self.assertEqual(len(rows), count)
        return rows

    def movie_log(self, index, field='status', value='going'):
        movie = self.movies[index]
        log = MovieLog.objects.create(user=self.user, movie=movie, action_type=field, action_result=str(value))
        record_activity('movie', movie.pk, [log], {field: {'to': value}})
        return log

    def like(self, index, liked=True):
        movie = self.movies[index]
        person_id = MoviePerson.objects.get(movie=movie).person_id
        _save_person_like(self.user, movie, 'director', person_id, liked)
        return MovieLog.objects.filter(movie=movie, action_type='director_like').latest('pk')

    def test_removing_plan_then_unliking_other_movie_preserves_first_credit(self):
        plan = self.movie_log(0)
        self.movie_log(1)
        self.like(0)
        self.like(1)
        event = ActivityEvent.objects.get()
        LogReaction.objects.create(user=self.friend, content_object=event, emoji='👍')
        delete_user_log(self.user, plan.pk, 'source_movie')
        self.like(1, False)
        [card] = self.feed()
        self.assertEqual(card['kind'], 'media_update')
        self.assertEqual(card['id'], event.pk)
        self.assertEqual(card['reactions'][0]['count'], 1)
        self.assertEqual([set(row['changes']) for row in card['items']], [{'director_likes'}, {'status'}])
        self.assertEqual(len(self.feed(True, viewer=self.friend)), 4)
        self.movie_log(2)
        self.assertEqual(len(self.feed()), 2)

    def test_last_like_removed_from_one_movie_restores_surviving_plan(self):
        plan = self.movie_log(0)
        other = self.movie_log(1)
        self.like(0)
        delete_user_log(self.user, plan.pk, 'source_movie')
        self.like(0, False)
        [card] = self.feed()
        self.assertEqual(card['kind'], 'plans')
        self.assertEqual(card['updated_at'], other.created)
        self.assertEqual(len(card['items']), 1)
        self.assertEqual([row['items'][0]['changes']['liked'] for row in self.feed(True, ['director_likes'])],
                         [False, True])

    def test_removing_old_like_does_not_remove_new_like(self):
        self.movie_log(0)
        old = self.like(0)
        unlike = self.like(0, False)
        new = self.like(0)
        for log in (old, unlike):
            delete_user_log(self.user, log.pk, 'source_movie')
            self.assertIn('director_likes', self.feed()[0]['items'][0]['changes'])
        delete_user_log(self.user, new.pk, 'source_movie')
        self.assertTrue(MoviePersonLike.objects.exists())
        self.assertNotIn('director_likes', self.feed()[0]['items'][0]['changes'])
        self.like(0, False)
        self.assertEqual(len(self.feed(True)), 2)

    def test_removing_last_action_does_not_merge_new_review_into_previous_plan(self):
        self.movie_log(0)
        watched = self.movie_log(0, 'status', 'watched')
        delete_user_log(self.user, watched.pk, 'source_movie')
        self.movie_log(0, 'review', 'First')
        self.assertEqual([set(card['items'][0]['changes']) for card in self.feed()], [{'review'}, {'status'}])

    def test_removing_one_of_two_credits_preserves_the_other_and_its_time(self):
        self.movie_log(0, 'status', 'watched')
        first = self.like(0)
        actor = Person.objects.create(tmdb_id=100, name='Actor')
        MoviePerson.objects.create(movie=self.movies[0], person=actor, role='actor')
        for liked in (True, False):
            _save_person_like(self.user, self.movies[0], 'actor', actor.pk, liked)
        [card] = self.feed()
        self.assertEqual(card['updated_at'], first.created)
        self.assertEqual(set(card['items'][0]['changes']), {'status', 'director_likes'})
        self.assertEqual(len(self.feed(True, ['actor_likes'])), 2)
        self.assertFalse(self.feed(False, ['actor_likes']))

    def test_stale_plans_kind_cannot_absorb_another_movie(self):
        plan = self.movie_log(0)
        self.movie_log(1)
        self.like(0)
        delete_user_log(self.user, plan.pk, 'source_movie')
        ActivityEvent.objects.update(kind='plans')
        self.assertEqual(self.feed()[0]['kind'], 'media_update')
        self.movie_log(2)
        self.assertEqual(len(self.feed()), 2)

    def test_unlike_after_full_card_hide_does_not_republish_hidden_rows(self):
        self.movie_log(0, 'review', 'First')
        self.like(0)
        [card] = self.feed()
        delete_user_log(self.user, card['id'], 'activity')
        self.like(0, False)
        self.assertFalse(self.feed())
        [unlike] = self.feed(True)
        self.assertFalse(unlike['items'][0]['changes']['liked'])

    def test_archived_credit_history_allows_individual_removal(self):
        first = self.like(0)
        second = self.like(0, False)
        self.assertFalse(self.feed())
        self.assertEqual(len(self.feed(True)), 2)
        delete_user_log(self.user, first.pk, 'source_movie')
        [unlike] = self.feed(True)
        self.assertEqual(unlike['id'], second.pk)
        delete_user_log(self.user, second.pk, 'source_movie')
        self.assertFalse(self.feed(True))

    def test_review_and_score_history_and_whole_card_hide(self):
        self.movie_log(0, 'score', 5)
        self.movie_log(0, 'review', 'First')
        score = self.movie_log(0, 'score', 9)
        review = self.movie_log(0, 'review', 'Second')
        self.assertEqual([row['items'][0]['changes']['review']['to'] for row in self.feed(True, ['review'])],
                         ['Second', 'First'])
        with self.assertRaises(LogNotFoundError):
            delete_user_log(self.friend, review.pk, 'source_movie')
        for log in (score, review):
            delete_user_log(self.user, log.pk, 'source_movie')
        [card] = self.feed()
        self.assertEqual(card['items'][0]['changes'], {'score': {'to': 5}, 'review': {'to': 'First'}})
        delete_user_log(self.user, card['id'], 'activity')
        self.assertFalse(self.feed(True))
        self.assertFalse(self.feed())
        self.assertEqual(MovieLog.objects.count(), 4)

    def episode_log(self, index, review=False):
        episode = self.episodes[index]
        field = 'review' if review else 'score'
        change = {'to': 'Text'} if review else {'to': 0, 'season_id': self.season.pk}
        log = EpisodeLog.objects.create(user=self.user, episode=episode, action_type=field, action_result=change['to'])
        record_activity('episode', episode.pk, [log], {field: change})
        return log

    def test_episode_review_survives_removing_watch_then_joins_no_new_batch(self):
        watched = self.episode_log(0)
        self.episode_log(1)
        self.episode_log(0, review=True)
        delete_user_log(self.user, watched.pk, 'source_episode')
        self.episode_log(2)
        self.assertEqual(len(self.feed()), 2)
        self.assertEqual(self.feed()[1]['items'][0]['changes'], {'review': {'to': 'Text'}})

    def test_removing_episode_batch_keeps_other_numbers(self):
        for numbers in ([[1, 1], [1, 2]], [[1, 3], [1, 4]]):
            log = ShowLog.objects.create(user=self.user, show=self.show, action_type='episodes', action_result=2)
            record_activity('show', self.show.pk, [log], {'episodes': {'to': 2, 'numbers': numbers}})
        delete_user_log(self.user, log.pk, 'source_show')
        self.assertEqual(self.feed()[0]['items'][0]['changes']['episodes'], {'to': 2, 'numbers': [[1, 1], [1, 2]]})

    def test_auto_feed_uses_viewer_preference_and_pages_individual_actions(self):
        first = self.movie_log(0, 'status', 'watched')
        middle = self.movie_log(1, 'status', 'watched')
        last = self.movie_log(0, 'score', 9)
        LogReaction.objects.create(user=self.friend, content_object=ActivityEvent.objects.latest('updated_at'),
                                   emoji='👍')
        url = f'/users/user/{self.user.pk}/log/'
        client = APIClient()
        client.force_authenticate(self.friend)
        regular = client.get(url, {'feed': 'auto'}).json()
        self.assertEqual(regular['count'], 2)
        self.assertEqual(regular['log'][0]['reactions'][0]['count'], 1)

        self.friend.compact_feed = True
        self.friend.save(update_fields=['compact_feed'])
        for page, source in enumerate((last, middle, first), start=1):
            payload = client.get(url, {'feed': 'auto', 'page_size': 1, 'page': page}).json()
            self.assertTrue(payload['compact_feed'])
            self.assertEqual(payload['count'], 3)
            [row] = payload['log']
            self.assertEqual((row['type'], row['id']), ('source_movie', source.pk))
            self.assertEqual(parse_datetime(row['created_at']), source.created)
            self.assertEqual(row['reactions'], [])
            self.assertEqual(set(row['items'][0]['changes']), {source.action_type})

    def test_friends_feed_filters_individual_actions_and_respects_privacy(self):
        self.movie_log(0, 'status', 'watched')
        score = self.movie_log(0, 'score', 9)
        self.movie_log(1, 'score', 8)
        UserFollow.objects.create(user=self.friend, followed_user=self.user)
        client = APIClient()
        client.force_authenticate(self.friend)
        url = '/users/user/friends_log/'
        params = {'feed': 'compact', 'query': 'inter', 'actions[]': ['score']}
        [row] = client.get(url, params).json()['log']
        self.assertEqual(row['id'], score.pk)
        self.assertEqual(row['user']['id'], self.user.pk)
        self.user.privacy = User.PRIVACY_NOBODY
        self.user.save(update_fields=['privacy'])
        self.assertEqual(client.get(url, params).json()['count'], 0)
        self.assertEqual(client.get(f'/users/user/{self.user.pk}/log/', params).status_code, 403)

    def test_compact_delete_targets_only_its_source_type_with_overlapping_ids(self):
        self.movie_log(0, 'status', 'watched')
        movie = self.movie_log(0, 'score', 8)
        log = EpisodeLog.objects.create(pk=movie.pk, user=self.user, episode=self.episodes[0],
                                        action_type='score', action_result=8)
        record_activity('episode', log.episode_id, [log], {'score': {'to': 8, 'season_id': self.season.pk}})
        client = APIClient()
        client.force_authenticate(self.user)
        response = client.delete(f'/users/user/{self.user.pk}/log/',
                                 {'id': movie.pk, 'type': 'source_movie'}, format='json')
        self.assertEqual(response.status_code, 204)
        [remaining] = self.feed(True, ['score'])
        self.assertEqual((remaining['type'], remaining['id']), ('source_episode', log.pk))
        self.assertEqual(len(self.feed()), 2)
