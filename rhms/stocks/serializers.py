from rest_framework import serializers
from .models import Produit, Stock


class StockSerializer(serializers.ModelSerializer):
    produit_nom = serializers.CharField(source='produit.nom', read_only=True)
    categorie = serializers.CharField(source='produit.categorie', read_only=True)
    unite_mesure = serializers.CharField(source='produit.unite_mesure', read_only=True)

    nom = serializers.CharField(write_only=True, required=False)
    unite = serializers.CharField(write_only=True, required=False)

    class Meta:
        model = Stock
        fields = [
            'id', 'produit', 'produit_nom', 'categorie', 'unite_mesure',
            'quantite', 'seuil_alerte', 'location', 'date_mise_a_jour',
            'nom', 'unite'
        ]
        extra_kwargs = {
            'produit': {'required': False, 'allow_null': True}
        }

    def get_fields(self):
        fields = super().get_fields()
        if self.instance is not None:
            # Après création, la quantité ne change que par un mouvement de stock.
            fields['quantite'].read_only = True
        else:
            fields['quantite'].required = False
        return fields

    def update(self, instance, validated_data):
        # `nom` / `unite` décrivent le produit, pas la ligne de stock.
        nom = validated_data.pop('nom', None)
        unite = validated_data.pop('unite', None)
        produit = instance.produit
        changed = []
        if nom and nom != produit.nom:
            produit.nom = nom
            changed.append('nom')
        if unite and unite != produit.unite_mesure:
            produit.unite_mesure = unite
            changed.append('unite_mesure')
        categorie = self.initial_data.get('categorie')
        if categorie and categorie != produit.categorie:
            produit.categorie = categorie
            changed.append('categorie')
        if changed:
            produit.save(update_fields=changed)
        return super().update(instance, validated_data)

    def create(self, validated_data):
        nom = validated_data.pop('nom', None)
        unite = validated_data.pop('unite', 'unités')
        categorie = self.initial_data.get('categorie', 'Humanitaire')
        produit = validated_data.pop('produit', None)

        if not produit and nom:
            produit, _ = Produit.objects.get_or_create(
                nom=nom,
                defaults={'categorie': categorie, 'unite_mesure': unite}
            )

        if not produit:
            produit, _ = Produit.objects.get_or_create(
                nom="Article sans nom",
                defaults={'categorie': "Humanitaire", 'unite_mesure': "unités"}
            )

        validated_data['produit'] = produit
        return super().create(validated_data)


class ProduitSerializer(serializers.ModelSerializer):
    stocks = StockSerializer(many=True, read_only=True)

    class Meta:
        model = Produit
        fields = '__all__'


class MouvementStockSerializer(serializers.ModelSerializer):
    produit_nom = serializers.CharField(source='produit.nom', read_only=True)
    unite_mesure = serializers.CharField(source='produit.unite_mesure', read_only=True)
    auteur_nom = serializers.SerializerMethodField(read_only=True)

    class Meta:
        from .models import MouvementStock
        model = MouvementStock
        fields = [
            'id', 'produit', 'produit_nom', 'unite_mesure', 'stock',
            'type_mouvement', 'quantite', 'stock_avant', 'stock_apres',
            'date_mouvement', 'auteur', 'auteur_nom', 'motif', 'reference_document'
        ]
        read_only_fields = ['stock_avant', 'stock_apres', 'date_mouvement', 'auteur']

    def get_auteur_nom(self, obj):
        if obj.auteur:
            return f"{obj.auteur.first_name} {obj.auteur.last_name}".strip() or obj.auteur.username
        return "Système"

