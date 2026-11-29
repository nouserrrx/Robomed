from django.db import models


class Beneficiaire(models.Model):
    TYPE_AIDE_CHOICES = [
        ('alimentaire', 'Aide alimentaire'),
        ('medicale', 'Aide médicale'),
        ('educative', 'Aide éducative'),
        ('logement', 'Aide au logement'),
        ('autre', 'Autre'),
    ]
    nom = models.CharField(max_length=100)
    prenom = models.CharField(max_length=100)
    email = models.EmailField(blank=True)
    telephone = models.CharField(max_length=20)
    adresse = models.TextField(blank=True)
    photo = models.ImageField(upload_to='beneficiaires/', blank=True, null=True)
    type_aide = models.CharField(max_length=20, choices=TYPE_AIDE_CHOICES, default='autre')
    date_enregistrement = models.DateTimeField(auto_now_add=True)
    statut = models.BooleanField(default=True)
    # Droit à l'effacement : données personnelles effacées, historique (distributions) conservé.
    anonymise = models.BooleanField(default=False)
    date_anonymisation = models.DateTimeField(null=True, blank=True)

    objects = models.Manager()

    @property
    def libelle_anonyme(self) -> str:
        """Désignation sans donnée personnelle, utilisée dans les journaux."""
        return f"Bénéficiaire #{self.pk}"

    def __str__(self) -> str:
        if self.anonymise:
            return self.libelle_anonyme
        return f"{self.prenom} {self.nom}"

