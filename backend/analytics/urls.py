from django.urls import path

from analytics.views import LikedMoviesView, ScoreComparisonView, TopPersonalitiesView, UserAnalyticsView


app_name = 'analytics'

urlpatterns = [
    path('users/<str:user_id>/stats/', UserAnalyticsView.as_view(), name='user-stats'),
    path('users/<str:user_id>/score-comparison/', ScoreComparisonView.as_view(), name='score-comparison'),
    path(
        'users/<str:user_id>/top-personalities/<int:person_id>/movies/',
        LikedMoviesView.as_view(),
        name='personality-liked-movies',
    ),
    path(
        'users/<str:user_id>/top-personalities/',
        TopPersonalitiesView.as_view(),
        name='top-personalities',
    ),
]

