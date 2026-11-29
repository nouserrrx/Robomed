from rest_framework.viewsets import ModelViewSet
from .models import Actualite, Evenement


from .serializers import ActualiteSerializer, EvenementSerializer
from accounts.permissions import IsAdminOrReadOnly, is_staff_member


class ActualiteViewSet(ModelViewSet):
    queryset = Actualite.objects.all().order_by('-date_publication')
    serializer_class = ActualiteSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        user = self.request.user
        if is_staff_member(user):
            return Actualite.objects.all().order_by('-date_publication')
        return Actualite.objects.filter(statut='publie').order_by('-date_publication')


class EvenementViewSet(ModelViewSet):
    queryset = Evenement.objects.all().order_by('-date_debut')
    serializer_class = EvenementSerializer
    permission_classes = [IsAdminOrReadOnly]
