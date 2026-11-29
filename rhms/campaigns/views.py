from django.db.models import Count, Q
from rest_framework.viewsets import ModelViewSet
from .models import Campagne
from .serializers import CampagneSerializer
from accounts.permissions import IsAdminOrReadOnly


class CampagneViewSet(ModelViewSet):
    # Projet et nombre de dons confirmés chargés dans la même requête (évite 2 requêtes par campagne).
    queryset = (
        Campagne.objects.all()
        .select_related('projet')
        .annotate(nb_dons_confirmes=Count('dons', filter=Q(dons__statut='confirme')))
        .order_by('-date_debut')
    )
    serializer_class = CampagneSerializer
    permission_classes = [IsAdminOrReadOnly]
