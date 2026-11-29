from rest_framework import serializers

from accounts.models import TeamMember
from .models import Certificat


class CertificatSerializer(serializers.ModelSerializer):
    """Vue administrateur du registre."""
    url_verification = serializers.ReadOnlyField()
    type_label = serializers.CharField(source='get_type_display', read_only=True)
    emis_par_nom = serializers.SerializerMethodField()

    class Meta:
        model = Certificat
        fields = [
            'id', 'numero', 'code', 'type', 'type_label', 'titulaire_nom', 'fonction', 'branche',
            'details', 'heures', 'date_emission', 'signataire_nom', 'signataire_titre',
            'lieu_emission', 'membre', 'candidature', 'emis_par_nom', 'revoque',
            'date_revocation', 'motif_revocation', 'url_verification', 'created_at',
        ]
        read_only_fields = [f for f in fields if f not in ('type', 'membre')]

    def get_emis_par_nom(self, obj):
        u = obj.emis_par
        return (f"{u.first_name} {u.last_name}".strip() or u.username) if u else None

    def validate(self, attrs):
        # Seule l'attestation d'engagement s'émet ici ; celle de bénévolat découle d'une mission terminée.
        if attrs.get('type') != 'engagement':
            raise serializers.ValidationError({'type': "Seule l'attestation d'engagement peut être émise ici."})
        if not attrs.get('membre'):
            raise serializers.ValidationError({'membre': "Choisissez le membre de l'équipe."})
        return attrs


class VerificationSerializer(serializers.ModelSerializer):
    """Vue publique : uniquement ce qui permet à un tiers de contrôler le certificat."""
    type_label = serializers.CharField(source='get_type_display', read_only=True)
    valide = serializers.SerializerMethodField()

    class Meta:
        model = Certificat
        fields = ['numero', 'type_label', 'titulaire_nom', 'fonction', 'branche', 'details', 'heures',
                  'date_emission', 'signataire_nom', 'signataire_titre', 'revoque', 'date_revocation', 'valide']

    def get_valide(self, obj):
        return not obj.revoque
