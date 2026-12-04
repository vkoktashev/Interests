from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from users.serializers import CurrentUserInfoSerializer


@method_decorator(never_cache, name='dispatch')
class GeneralViewSet(GenericViewSet):
    serializer_class = CurrentUserInfoSerializer

    @action(
        detail=False,
        methods=['get', 'post'],
        permission_classes=[AllowAny],
    )
    def init(self, request):
        if not request.user.is_authenticated:
            return Response({})
        return Response({'user': CurrentUserInfoSerializer(request.user).data})
