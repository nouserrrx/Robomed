import secrets

from django.conf import settings
from django.db import models
from django.utils import timezone


def generer_code_verification() -> str:
    """Code non devinable imprimé sous le QR code (ex. 7F3A-91C2-B4)."""
    raw = secrets.token_hex(5).upper()
    return f"{raw[:4]}-{raw[4:8]}-{raw[8:]}"


class Certificat(models.Model):
    """Registre des certificats émis par RoBomed.

    Chaque certificat porte un numéro lisible (RBM-2026-0001) et un code de vérification
    aléatoire : le QR code mène à /verifier/<code>, où un tiers (école, employeur) peut
    contrôler son authenticité. Un certificat n'est jamais supprimé : il est révoqué.
    """
    TYPE_CHOICES = [
        ('engagement', "Attestation d'engagement"),
        ('benevolat', 'Attestation de bénévolat'),
    ]

    # Vide le temps du premier enregistrement (il dépend de la clé primaire), donc null plutôt que ''.
    numero = models.CharField(max_length=30, unique=True, null=True, blank=True)
    code = models.CharField(max_length=20, unique=True, default=generer_code_verification, editable=False)
    type = models.CharField(max_length=20, choices=TYPE_CHOICES)

    # Contenu figé au moment de l'émission : le certificat reste identique même si la fiche change.
    titulaire_nom = models.CharField(max_length=200)
    fonction = models.CharField(max_length=200, blank=True)
    branche = models.CharField(max_length=50, blank=True)
    details = models.CharField(max_length=300, blank=True)
    heures = models.PositiveIntegerField(null=True, blank=True)
    date_emission = models.DateField(default=timezone.localdate)

    signataire_nom = models.CharField(max_length=200)
    signataire_titre = models.CharField(max_length=200)
    lieu_emission = models.CharField(max_length=100)

    membre = models.ForeignKey('accounts.TeamMember', on_delete=models.SET_NULL, null=True, blank=True, related_name='certificats')
    candidature = models.ForeignKey('projects.MissionCandidature', on_delete=models.SET_NULL, null=True, blank=True, related_name='certificats')
    emis_par = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='certificats_emis')

    revoque = models.BooleanField(default=False)
    date_revocation = models.DateTimeField(null=True, blank=True)
    motif_revocation = models.CharField(max_length=300, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    objects = models.Manager()

    class Meta:
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if not self.signataire_nom:
            self.signataire_nom = settings.CERT_SIGNATAIRE_NOM
        if not self.signataire_titre:
            self.signataire_titre = settings.CERT_SIGNATAIRE_TITRE
        if not self.lieu_emission:
            self.lieu_emission = settings.CERT_LIEU
        super().save(*args, **kwargs)
        if not self.numero:
            # Numéro séquentiel lisible, dérivé de la clé primaire (unique par construction).
            self.numero = f"RBM-{self.date_emission:%Y}-{self.pk:04d}"
            super().save(update_fields=['numero'])

    @property
    def url_verification(self) -> str:
        return f"{settings.PUBLIC_SITE_URL}/verifier/{self.code}"

    def __str__(self) -> str:
        return f"{self.numero} — {self.titulaire_nom}"
