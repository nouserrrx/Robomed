"""Registre des stocks : toute variation de quantité passe par `record_movement`.

Ces fonctions doivent être appelées dans une transaction (`transaction.atomic()`) :
elles verrouillent la ligne de stock (`select_for_update`) pour éviter deux débits
concurrents du même stock.

Les erreurs métier sont levées en `django.core.exceptions.ValidationError` ; le gestionnaire
d'exceptions de l'API (`backend.exceptions`) les convertit en réponses 400.
"""
from decimal import Decimal

from django.core.exceptions import ValidationError

from accounts.models import IncidentLog
from .models import MouvementStock, Stock

ENTRY_TYPES = ('entree', 'retour')
EXIT_TYPES = ('sortie', 'perte')


def resolve_stock(produit, stock=None, *, create_if_missing=False) -> Stock:
    """Retourne (verrouillée) la ligne de stock à utiliser pour ce produit.

    - `stock` fourni : il doit appartenir au produit.
    - sinon : le produit doit avoir un seul stock. S'il est stocké à plusieurs endroits,
      l'appelant doit préciser lequel ; s'il n'en a aucun, on en crée un vide seulement
      si `create_if_missing` (première réception d'un produit).
    """
    if stock is not None:
        if stock.produit_id != produit.pk:
            raise ValidationError({'stock': f"Ce stock ne contient pas le produit « {produit.nom} »."})
        return Stock.objects.select_for_update().get(pk=stock.pk)

    candidates = list(Stock.objects.select_for_update().filter(produit=produit).order_by('pk')[:2])
    if len(candidates) == 1:
        return candidates[0]
    if len(candidates) > 1:
        raise ValidationError({'stock': f"« {produit.nom} » est stocké à plusieurs endroits : précisez le stock à utiliser."})
    if create_if_missing:
        return Stock.objects.create(produit=produit, quantite=0)
    raise ValidationError({'stock': f"Aucun stock enregistré pour « {produit.nom} »."})


def record_movement(*, stock, type_mouvement, quantite, auteur=None, motif='', reference_document='') -> MouvementStock:
    """Applique un mouvement à un stock verrouillé et l'inscrit au registre."""
    quantite = Decimal(quantite)
    if type_mouvement == 'ajustement':
        if quantite < 0:
            raise ValidationError({'quantite': "Un ajustement ne peut pas fixer un stock négatif."})
    elif quantite <= 0:
        raise ValidationError({'quantite': 'La quantité doit être supérieure à zéro.'})

    stock_avant = stock.quantite
    if type_mouvement in ENTRY_TYPES:
        stock_apres = stock_avant + quantite
    elif type_mouvement in EXIT_TYPES:
        if stock_avant < quantite:
            raise ValidationError({'quantite': f"Stock insuffisant pour « {stock.produit.nom} » ({stock.location or 'stock'}). Disponible : {stock_avant}, demandé : {quantite}."})
        stock_apres = stock_avant - quantite
    elif type_mouvement == 'ajustement':
        stock_apres = quantite
    else:
        raise ValidationError({'type_mouvement': f"Type de mouvement inconnu : {type_mouvement}."})

    stock.quantite = stock_apres
    stock.save(update_fields=['quantite', 'date_mise_a_jour'])

    mouvement = MouvementStock.objects.create(
        produit=stock.produit,
        stock=stock,
        type_mouvement=type_mouvement,
        quantite=quantite,
        stock_avant=stock_avant,
        stock_apres=stock_apres,
        auteur=auteur,
        motif=motif,
        reference_document=reference_document,
    )

    if stock.seuil_alerte > 0 and stock.quantite <= stock.seuil_alerte:
        produit = stock.produit
        IncidentLog.objects.create(
            level='WARNING',
            source='STOCK',
            message=f"Alerte stock bas : {produit.nom} ({stock.quantite} {produit.unite_mesure} restant, seuil : {stock.seuil_alerte})",
            user=auteur,
        )
    return mouvement
