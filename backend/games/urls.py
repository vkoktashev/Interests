from rest_framework import routers

from games.studio_viewset import StudioViewSet
from games.viewsets import SearchGamesViewSet, GameViewSet
from games.top_rated_viewset import TopRatedGamesViewSet
from games.trending_viewset import TrendingGamesViewSet

router = routers.DefaultRouter()
router.register('search', SearchGamesViewSet, basename='search')
router.register('studio', StudioViewSet, basename='studio')
router.register('game', GameViewSet, basename='game')
router.register('top_rated', TopRatedGamesViewSet, basename='top-rated')
router.register('trending', TrendingGamesViewSet, basename='trending')

urlpatterns = router.urls
