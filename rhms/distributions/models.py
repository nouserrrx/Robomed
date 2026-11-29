from django.core.exceptions import ValidationError
from django.db import models, transaction


class Distribution(models.Model):
    # PROTECT : supprimer un produit ou un bénéficiaire effacerait l'historique des distributions.
    produit = models.ForeignKey('stocks.Produit', on_delete=models.PROTECT, related_name='distributions')
    # Stock (lieu) débité. Optionnel à la saisie si le produit n'a qu'un seul stock.
    stock = models.ForeignKey('stocks.Stock', on_delete=models.SET_NULL, null=True, blank=True, related_name='distributions')
    beneficiaire = models.ForeignKey('beneficiaries.Beneficiaire', on_delete=models.PROTECT, related_name='distributions')
    quantite = models.DecimalField(max_digits=10, decimal_places=2)
    date_distribution = models.DateTimeField(auto_now_add=True)
    lieu = models.CharField(max_length=200, blank=True)
    coordonnee = models.ForeignKey('accounts.CustomUser', on_delete=models.SET_NULL, null=True, blank=True, related_name='distributions')
    notes = models.TextField(blank=True)

    objects = models.Manager()

    def __str__(self) -> str:
        return f"Distribution {self.produit.nom} - {self.beneficiaire}"

    def clean(self):
        super().clean()
        if self.quantite is not None and self.quantite <= 0:
            raise ValidationError({'quantite': 'La quantité distribuée doit être supérieure à zéro.'})

    # ── Mouvements de stock ──
    # Qui agit : posé par la vue (`_auteur`) pour une modification ou suppression, sinon le coordinateur.
    def _actor(self):
        return getattr(self, '_auteur', None) or self.coordonnee

    def _record(self, stock, type_mouvement, quantite, motif, reference=None):
        from stocks.services import record_movement
        record_movement(
            stock=stock,
            type_mouvement=type_mouvement,
            quantite=quantite,
            auteur=self._actor(),
            motif=motif,
            reference_document=reference or f"DIST-{self.pk}",
        )

    def save(self, *args, **kwargs):
        from stocks.services import resolve_stock
        from stocks.models import Stock

        if self.quantite is None or self.quantite <= 0:
            raise ValidationError({'quantite': 'La quantité distribuée doit être supérieure à zéro.'})

        with transaction.atomic():
            old = None
            if self.pk is not None:
                old = Distribution.objects.select_for_update().filter(pk=self.pk).first()

            # Stock visé : celui choisi, ou l'unique stock du produit (sinon erreur explicite).
            # On ne distribue plus à un bénéficiaire anonymisé (création ou réaffectation).
            if self.beneficiaire.anonymise and (old is None or old.beneficiaire_id != self.beneficiaire_id):
                raise ValidationError({'beneficiaire': "Ce bénéficiaire a été anonymisé : impossible de lui attribuer une distribution."})

            target = resolve_stock(self.produit, self.stock)
            self.stock = target
            is_new = old is None
            super().save(*args, **kwargs)
            motif = f"Distribution au bénéficiaire #{self.beneficiaire_id} ({self.lieu or 'Terrain'})"

            if is_new:
                self._record(target, 'sortie', self.quantite, motif)
                return

            if old.stock_id == target.pk:
                diff = self.quantite - old.quantite
                if diff > 0:
                    self._record(target, 'sortie', diff, motif)
                elif diff < 0:
                    self._record(target, 'retour', -diff, f"Correction de la distribution {self.pk}")
                return

            # Changement de produit ou de lieu : on rend tout à l'ancien stock, puis on débite le nouveau.
            if old.stock_id:
                old_stock = Stock.objects.select_for_update().filter(pk=old.stock_id).first()
                if old_stock:
                    self._record(old_stock, 'retour', old.quantite, f"Distribution {self.pk} réaffectée")
            self._record(target, 'sortie', self.quantite, motif)

    def delete(self, *args, **kwargs):
        from stocks.models import Stock
        with transaction.atomic():
            stock = Stock.objects.select_for_update().filter(pk=self.stock_id).first() if self.stock_id else None
            if stock:
                self._record(stock, 'retour', self.quantite, f"Annulation distribution (bénéficiaire #{self.beneficiaire_id})",
                             reference=f"DIST-CANCEL-{self.pk}")
            return super().delete(*args, **kwargs)
