from rest_framework.viewsets import ModelViewSet, GenericViewSet
from rest_framework import mixins
from rest_framework.exceptions import ValidationError
from django.db import transaction
from .models import Produit, Stock, MouvementStock
from .serializers import ProduitSerializer, StockSerializer, MouvementStockSerializer
from accounts.permissions import IsAdminOrCoordinator
from accounts.models import IncidentLog


class ProduitViewSet(ModelViewSet):
    queryset = Produit.objects.all()
    serializer_class = ProduitSerializer
    permission_classes = [IsAdminOrCoordinator]


class StockViewSet(ModelViewSet):
    queryset = Stock.objects.all()
    serializer_class = StockSerializer
    permission_classes = [IsAdminOrCoordinator]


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
        with transaction.atomic():
            produit = serializer.validated_data.get('produit')
            stock = serializer.validated_data.get('stock')
            type_mvt = serializer.validated_data.get('type_mouvement')
            quantite = serializer.validated_data.get('quantite')

            if quantite <= 0:
                raise ValidationError({'quantite': 'La quantité doit être supérieure à zéro.'})

            if not stock:
                stock, _ = Stock.objects.select_for_update().get_or_create(
                    produit=produit,
                    defaults={'quantite': 0}
                )
            else:
                stock = Stock.objects.select_for_update().get(pk=stock.pk)

            stock_avant = stock.quantite

            if type_mvt in ['entree', 'retour']:
                stock_apres = stock_avant + quantite
            elif type_mvt in ['sortie', 'perte']:
                if stock_avant < quantite:
                    raise ValidationError({'quantite': f"Stock insuffisant. Disponible : {stock_avant}, demandé : {quantite}."})
                stock_apres = stock_avant - quantite
            elif type_mvt == 'ajustement':
                stock_apres = quantite
            else:
                stock_apres = stock_avant

            stock.quantite = stock_apres
            stock.save()

            user = self.request.user if (self.request.user and self.request.user.is_authenticated) else None

            # Enregistrement du mouvement
            mvt = serializer.save(
                stock=stock,
                stock_avant=stock_avant,
                stock_apres=stock_apres,
                auteur=user
            )

            # Alerte si le seuil critique est atteint
            if stock.seuil_alerte > 0 and stock.quantite <= stock.seuil_alerte:
                IncidentLog.objects.create(
                    level='WARNING',
                    source='STOCK',
                    message=f"Alerte stock bas : {produit.nom} ({stock.quantite} {produit.unite_mesure} restant, seuil : {stock.seuil_alerte})",
                    user=user
                )

            return mvt

