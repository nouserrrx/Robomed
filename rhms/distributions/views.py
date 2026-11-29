from rest_framework.viewsets import ModelViewSet
from .models import Distribution
from .serializers import DistributionSerializer
from accounts.permissions import IsAdminOrCoordinator


class DistributionViewSet(ModelViewSet):
    queryset = Distribution.objects.all().select_related('produit', 'beneficiaire', 'stock')
    serializer_class = DistributionSerializer
    permission_classes = [IsAdminOrCoordinator]

    def perform_create(self, serializer):
        serializer.save(coordonnee=self.request.user)

    def perform_update(self, serializer):
        serializer.instance._auteur = self.request.user
        serializer.save()

    def perform_destroy(self, instance):
        instance._auteur = self.request.user
        instance.delete()
