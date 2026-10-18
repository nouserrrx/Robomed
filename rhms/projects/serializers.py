from rest_framework import serializers
from .models import Projet, Mission


class MissionSerializer(serializers.ModelSerializer):
    projet_titre = serializers.CharField(source='projet.titre', read_only=True)
    benevole_nom = serializers.SerializerMethodField()
    nb_candidatures = serializers.IntegerField(source='candidatures.count', read_only=True)

    class Meta:
        model = Mission
        fields = '__all__'

    def get_benevole_nom(self, obj) -> str:
        if obj.benevole and obj.benevole.utilisateur:
            u = obj.benevole.utilisateur
            full = f"{u.first_name} {u.last_name}".strip()
            return full or u.username
        return "Non assigné"


class MissionCandidatureSerializer(serializers.ModelSerializer):
    mission_titre = serializers.CharField(source='mission.titre', read_only=True)
    projet_titre = serializers.CharField(source='mission.projet.titre', read_only=True)
    benevole_nom = serializers.SerializerMethodField(read_only=True)
    benevole_email = serializers.SerializerMethodField(read_only=True)

    class Meta:
        from .models import MissionCandidature
        model = MissionCandidature
        fields = [
            'id', 'mission', 'mission_titre', 'projet_titre',
            'benevole', 'benevole_nom', 'benevole_email',
            'statut', 'motivation', 'disponibilites',
            'heures_validees', 'date_candidature', 'notes_coordination'
        ]
        read_only_fields = ['date_candidature']

    def get_benevole_nom(self, obj) -> str:
        if obj.benevole and obj.benevole.utilisateur:
            u = obj.benevole.utilisateur
            return f"{u.first_name} {u.last_name}".strip() or u.username
        return "Bénévole"

    def get_benevole_email(self, obj) -> str:
        if obj.benevole and obj.benevole.utilisateur:
            return obj.benevole.utilisateur.email or ''
        return ''


class ProjetSerializer(serializers.ModelSerializer):
    missions = MissionSerializer(many=True, read_only=True)

    class Meta:
        model = Projet
        fields = '__all__'
