from rest_framework import routers
from django.urls import path, re_path
from rest_framework.permissions import AllowAny

from general.title_context import TitleContextView
from general.viewsets import GeneralViewSet

router = routers.DefaultRouter()
router.register('', GeneralViewSet, basename='general')

urlpatterns = [
    re_path(
        r'^title-context/(?P<kind>game|movie|show)/(?P<key>[a-zA-Z0-9_-]+)/$',
        TitleContextView.as_view(),
        name='title-context',
    ),
    path(
        'init',
        GeneralViewSet.as_view(
            {'get': 'init', 'post': 'init'},
            permission_classes=[AllowAny],
        ),
        name='general-init-no-slash',
    ),
    path(
        'init/',
        GeneralViewSet.as_view(
            {'get': 'init', 'post': 'init'},
            permission_classes=[AllowAny],
        ),
        name='general-init',
    ),
]

urlpatterns += router.urls
