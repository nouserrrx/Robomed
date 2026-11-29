from rest_framework import serializers
from .models import Distribution


class DistributionSerializer(serializers.ModelSerializer):
    produit_nom = serializers.ReadOnlyField(source='produit.nom')
    beneficiaire_nom = serializers.ReadOnlyField(source='beneficiaire.__str__')
    stock_location = serializers.ReadOnlyField(source='stock.location')

    class Meta:
        model = Distribution
        fields = '__all__'
        # Le coordinateur est toujours l'utilisateur qui enregistre la distribution.
        read_only_fields = ['coordonnee', 'date_distribution']

    def validate_quantite(self, value):
        if value <= 0:
            raise serializers.ValidationError('La quantité distribuée doit être supérieure à zéro.')
        return value
    # Disponibilité du stock et cohérence produit/stock : vérifiées dans Distribution.save(),
    # sous verrou, et renvoyées en 400 par backend.exceptions.
