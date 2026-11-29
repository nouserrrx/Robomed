from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from accounts.permissions import IsAdmin, IsAdminOrCoordinator
from .models import Beneficiaire
from .serializers import BeneficiaireSerializer
from .services import anonymiser_beneficiaire, delete_photo_file


class BeneficiaireViewSet(ModelViewSet):
    """
    Protection stricte des données sensibles des bénéficiaires vulnérables (PII, RGPD, Loi 25).
    Accès réservé aux administrateurs et coordinateurs de terrain.
    - Un bénéficiaire sans historique peut être supprimé (photo effacée du disque).
    - Avec un historique de distributions, la suppression est refusée (409) : on l'anonymise
      (action réservée aux administrateurs, irréversible).
    """
    queryset = Beneficiaire.objects.all()
    serializer_class = BeneficiaireSerializer
    permission_classes = [IsAdminOrCoordinator]

    def update(self, request, *args, **kwargs):
        if self.get_object().anonymise:
            return Response({'error': "Un bénéficiaire anonymisé ne peut plus être modifié."},
                            status=status.HTTP_400_BAD_REQUEST)
        return super().update(request, *args, **kwargs)

    def perform_destroy(self, instance):
        photo_name, storage = (instance.photo.name, instance.photo.storage) if instance.photo else ('', None)
        instance.delete()
        if storage:
            delete_photo_file(photo_name, storage)

    @action(detail=True, methods=['post'], permission_classes=[IsAdmin])
    def anonymiser(self, request, pk=None):
        beneficiaire = anonymiser_beneficiaire(self.get_object(), request.user)
        return Response(self.get_serializer(beneficiaire).data)
