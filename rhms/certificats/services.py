"""Émission des certificats : une seule attestation valide à la fois par membre ou par mission."""
import re

from django.utils import timezone

from .models import Certificat

FLAGS = re.compile('[\U0001F1E6-\U0001F1FF]')


def _branche_lisible(branche: str) -> str:
    return FLAGS.sub('', branche or '').strip()


def revoquer(certificat: Certificat, motif: str = '') -> Certificat:
    if not certificat.revoque:
        certificat.revoque = True
        certificat.date_revocation = timezone.now()
        certificat.motif_revocation = motif[:300]
        certificat.save(update_fields=['revoque', 'date_revocation', 'motif_revocation'])
    return certificat


def emettre_engagement(membre, emis_par) -> tuple[Certificat, bool]:
    """Attestation d'engagement d'un membre de l'équipe. Renvoie (certificat, créé ?)."""
    existant = Certificat.objects.filter(membre=membre, type='engagement', revoque=False).first()
    if existant:
        return existant, False
    certificat = Certificat.objects.create(
        type='engagement',
        titulaire_nom=membre.nom,
        fonction=membre.role,
        branche=_branche_lisible(membre.branch),
        membre=membre,
        emis_par=emis_par,
    )
    return certificat, True


def attestation_benevolat(candidature, emis_par=None) -> Certificat:
    """Attestation d'une mission terminée. Si les heures certifiées ont changé depuis l'émission,
    l'ancienne attestation est révoquée et une nouvelle est émise."""
    existant = Certificat.objects.filter(candidature=candidature, type='benevolat', revoque=False).first()
    if existant and existant.heures == candidature.heures_validees:
        return existant
    if existant:
        revoquer(existant, 'Heures certifiées mises à jour')

    user = candidature.benevole.utilisateur if candidature.benevole else None
    nom = (f"{user.first_name} {user.last_name}".strip() or user.username) if user else 'Bénévole RoBomed'
    mission = candidature.mission
    details = f"mission « {mission.titre} » du projet « {mission.projet.titre} »"
    return Certificat.objects.create(
        type='benevolat',
        titulaire_nom=nom,
        fonction='Bénévole',
        details=details[:300],
        heures=candidature.heures_validees,
        candidature=candidature,
        emis_par=emis_par,
    )
