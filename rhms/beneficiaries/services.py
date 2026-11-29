"""Droit à l'effacement (RGPD / Loi 25 du Québec) pour les bénéficiaires.

Un bénéficiaire qui a reçu des distributions ne peut pas être supprimé sans détruire
l'historique des stocks. On efface donc ses données personnelles et on conserve
uniquement des données non identifiantes (type d'aide, dates, quantités distribuées).
"""
import re

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from accounts.models import IncidentLog
from .models import Beneficiaire

NOM_ANONYME = 'Anonymisé'


def delete_photo_file(name: str, storage) -> None:
    """Supprime le fichier photo du disque après validation de la transaction."""
    if name:
        transaction.on_commit(lambda: storage.delete(name))


def _scrub(text: str, names: list[str], label: str) -> str:
    for name in names:
        text = re.sub(re.escape(name), label, text, flags=re.IGNORECASE)
    return text


def anonymiser_beneficiaire(beneficiaire: Beneficiaire, acteur) -> Beneficiaire:
    from distributions.models import Distribution
    from stocks.models import MouvementStock

    with transaction.atomic():
        b = Beneficiaire.objects.select_for_update().get(pk=beneficiaire.pk)
        if b.anonymise:
            raise ValidationError({'error': 'Ce bénéficiaire est déjà anonymisé.'})

        label = b.libelle_anonyme
        # Formes sous lesquelles le nom a pu être écrit dans les textes libres.
        names = [n for n in {f"{b.prenom} {b.nom}".strip(), f"{b.nom} {b.prenom}".strip()} if len(n) >= 3]
        photo_name, storage = (b.photo.name, b.photo.storage) if b.photo else ('', None)

        b.nom = NOM_ANONYME
        b.prenom = f"#{b.pk}"
        b.email = ''
        b.telephone = ''
        b.adresse = ''
        b.photo = None
        b.statut = False
        b.anonymise = True
        b.date_anonymisation = timezone.now()
        b.save()

        # Le nom a pu être écrit dans le journal des stocks (ancien format des motifs)
        # et dans les notes de distribution : on le remplace par le libellé anonyme.
        for name in names:
            for mvt in MouvementStock.objects.filter(motif__icontains=name):
                mvt.motif = _scrub(mvt.motif, names, label)
                mvt.save(update_fields=['motif'])
            for dist in Distribution.objects.filter(beneficiaire=b, notes__icontains=name):
                dist.notes = _scrub(dist.notes, names, label)
                # update() : pas de Distribution.save(), qui recalculerait les mouvements de stock.
                Distribution.objects.filter(pk=dist.pk).update(notes=dist.notes)

        IncidentLog.objects.create(
            level='WARNING',
            source='RGPD',
            message=f"{label} anonymisé (données personnelles effacées) par {acteur.username}",
            user=acteur,
        )
        if storage:
            delete_photo_file(photo_name, storage)
    return b
