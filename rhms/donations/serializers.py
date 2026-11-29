from rest_framework import serializers
from accounts.permissions import is_staff_member
from .models import Don

# Champs que seule l'équipe peut fixer ; pour le public ils sont imposés par le serveur.
STAFF_ONLY_FIELDS = ('donateur', 'reference', 'statut')


class DonSerializer(serializers.ModelSerializer):
    donateur_nom = serializers.SerializerMethodField(read_only=True)
    campagne_titre = serializers.CharField(source='campagne.titre', read_only=True)

    class Meta:
        model = Don
        fields = '__all__'
        # Le reçu est généré à la volée (action `recu`) : jamais téléversé par un client.
        read_only_fields = ['recu_pdf', 'date_don']
        extra_kwargs = {'reference': {'required': False}}

    def get_fields(self):
        fields = super().get_fields()
        request = self.context.get('request')
        if not (request and is_staff_member(request.user)):
            for name in STAFF_ONLY_FIELDS:
                fields[name].read_only = True
        return fields

    def get_donateur_nom(self, obj):
        if obj.donateur:
            return f"{obj.donateur.first_name} {obj.donateur.last_name}".strip() or obj.donateur.username
        return obj.nom_donateur or "Donateur Anonyme"

    def validate_montant(self, value):
        if value <= 0:
            raise serializers.ValidationError("Le montant du don doit être supérieur à zéro.")
        return value
