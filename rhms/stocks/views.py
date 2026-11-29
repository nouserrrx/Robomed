from django.db import transaction
from rest_framework import mixins, status
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet, ModelViewSet

from accounts.permissions import IsAdminOrCoordinator
from .models import MouvementStock, Produit, Stock
from .serializers import MouvementStockSerializer, ProduitSerializer, StockSerializer
from .services import record_movement, resolve_stock


def _acting_user(request):
    return request.user if (request.user and request.user.is_authenticated) else None


class ProduitViewSet(ModelViewSet):
    """Catalogue des produits. Un produit qui a un historique (mouvements, distributions)
    ne peut pas être supprimé : la suppression effacerait le registre (renvoie 409)."""
    queryset = Produit.objects.all()
    serializer_class = ProduitSerializer
    permission_classes = [IsAdminOrCoordinator]


class StockViewSet(ModelViewSet):
    """
    Lignes de stock (un produit peut être stocké à plusieurs endroits).
    La quantité n'est jamais modifiable directement : elle ne change que par un mouvement
    (/stocks/mouvements/), afin que le registre reste complet.
    """
    queryset = Stock.objects.all().select_related('produit')
    serializer_class = StockSerializer
    permission_classes = [IsAdminOrCoordinator]

    def perform_create(self, serializer):
        initial = serializer.validated_data.pop('quantite', 0) or 0
        with transaction.atomic():
            stock = serializer.save(quantite=0)
            if initial:
                record_movement(
                    stock=Stock.objects.select_for_update().get(pk=stock.pk),
                    type_mouvement='entree',
                    quantite=initial,
                    auteur=_acting_user(self.request),
                    motif='Stock initial',
                )
                stock.refresh_from_db()

    def destroy(self, request, *args, **kwargs):
        stock = self.get_object()
        if stock.quantite != 0:
            return Response(
                {'error': "Ce stock n'est pas vide. Enregistrez d'abord une sortie, une perte ou un ajustement à 0."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)


class MouvementStockViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, GenericViewSet):
    """
    Journal d'audit et traçabilité de tous les mouvements de stock (immuable / append-only).
    Gère les entrées, sorties, pertes et ajustements avec calcul automatique des soldes.
    Toute modification ou suppression d'un mouvement passé est interdite pour préserver l'intégrité comptable.
    """
    queryset = MouvementStock.objects.all().select_related('produit', 'stock', 'auteur')
    serializer_class = MouvementStockSerializer
    permission_classes = [IsAdminOrCoordinator]

    def perform_create(self, serializer):
        data = serializer.validated_data
        with transaction.atomic():
            stock = resolve_stock(
                data['produit'],
                data.get('stock'),
                # Première réception d'un produit : on crée sa ligne de stock.
                create_if_missing=data['type_mouvement'] in ('entree', 'ajustement'),
            )
            serializer.instance = record_movement(
                stock=stock,
                type_mouvement=data['type_mouvement'],
                quantite=data['quantite'],
                auteur=_acting_user(self.request),
                motif=data.get('motif', ''),
                reference_document=data.get('reference_document', ''),
            )
