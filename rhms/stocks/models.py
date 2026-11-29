from django.db import models


class Produit(models.Model):
    nom = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    categorie = models.CharField(max_length=100, blank=True)
    unite_mesure = models.CharField(max_length=50, default='unité')

    objects = models.Manager()

    def __str__(self) -> str:
        return str(self.nom)


class Stock(models.Model):
    produit = models.ForeignKey(Produit, on_delete=models.CASCADE, related_name='stocks')
    quantite = models.DecimalField(max_digits=10, decimal_places=2)
    seuil_alerte = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    location = models.CharField(max_length=150, default="🇹🇩 N'Djamena (Tchad)", blank=True)
    date_mise_a_jour = models.DateTimeField(auto_now=True)

    objects = models.Manager()

    def __str__(self) -> str:
        return f"{self.produit.nom} - {self.quantite}"


class MouvementStock(models.Model):
    TYPE_CHOICES = [
        ('entree', 'Entrée / Approvisionnement'),
        ('sortie', 'Sortie / Distribution'),
        ('perte', 'Perte / Avarie'),
        ('ajustement', 'Ajustement inventaire'),
        ('retour', 'Retour en stock'),
    ]
    # PROTECT : le registre des mouvements ne doit jamais disparaître avec un produit.
    produit = models.ForeignKey(Produit, on_delete=models.PROTECT, related_name='mouvements')
    stock = models.ForeignKey(Stock, on_delete=models.SET_NULL, null=True, blank=True, related_name='mouvements')
    type_mouvement = models.CharField(max_length=20, choices=TYPE_CHOICES)
    quantite = models.DecimalField(max_digits=10, decimal_places=2)
    stock_avant = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    stock_apres = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    date_mouvement = models.DateTimeField(auto_now_add=True)
    auteur = models.ForeignKey('accounts.CustomUser', on_delete=models.SET_NULL, null=True, blank=True, related_name='mouvements_stock')
    motif = models.CharField(max_length=255, blank=True)
    reference_document = models.CharField(max_length=100, blank=True, help_text="N° de bon, reçu ou distribution")

    objects = models.Manager()

    class Meta:
        ordering = ['-date_mouvement', '-id']

    def __str__(self) -> str:
        return f"[{self.type_mouvement}] {self.produit.nom} ({self.quantite}) - {self.date_mouvement.strftime('%d/%m/%Y')}"


