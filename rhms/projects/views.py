from django.http import HttpResponse
from rest_framework.viewsets import ModelViewSet
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from .models import Projet, Mission, MissionCandidature
from .serializers import ProjetSerializer, MissionSerializer, MissionCandidatureSerializer
from accounts.permissions import IsAdminOrReadOnly, IsAdminOrCoordinator


class ProjetViewSet(ModelViewSet):
    queryset = Projet.objects.all().order_by('-date_debut')
    serializer_class = ProjetSerializer
    permission_classes = [IsAdminOrReadOnly]


class MissionViewSet(ModelViewSet):
    queryset = Mission.objects.all().order_by('-date_debut').prefetch_related('candidatures')
    serializer_class = MissionSerializer
    permission_classes = [IsAdminOrReadOnly]

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def apply(self, request, pk=None):
        mission = self.get_object()
        user = request.user
        
        # Récupérer ou créer le profil bénévole
        if hasattr(user, 'benevole'):
            benevole = user.benevole
        else:
            from volunteers.models import Benevole
            benevole, _ = Benevole.objects.get_or_create(
                utilisateur=user,
                defaults={'competences': 'Candidat spontané', 'statut': False}
            )

        motivation = request.data.get('motivation', '')
        disponibilites = request.data.get('disponibilites', '')

        candidature, created = MissionCandidature.objects.get_or_create(
            mission=mission,
            benevole=benevole,
            defaults={
                'motivation': motivation,
                'disponibilites': disponibilites,
                'statut': 'en_attente'
            }
        )

        if not created and candidature.statut == 'refusee':
            candidature.statut = 'en_attente'
            candidature.motivation = motivation
            candidature.disponibilites = disponibilites
            candidature.save()

        # Si aucune affectation directe, assigner le bénévole principal
        if not mission.benevole:
            mission.benevole = benevole
            mission.save(update_fields=['benevole'])

        return Response({
            'status': 'applied',
            'candidature_id': candidature.id,
            'message': f'Candidature enregistrée pour la mission "{mission.titre}". La coordination RoBomed étudiera votre dossier.'
        }, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class MissionCandidatureViewSet(ModelViewSet):
    """
    Gestion complète des candidatures aux missions humanitaires.
    """
    queryset = MissionCandidature.objects.all().select_related('mission', 'benevole', 'benevole__utilisateur')
    serializer_class = MissionCandidatureSerializer

    def get_permissions(self):
        if self.action in ['create', 'attestation']:
            return [AllowAny()]
        if self.action in ['list', 'retrieve']:
            return [IsAuthenticated()]
        return [IsAdminOrCoordinator()]

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return MissionCandidature.objects.none()
        if user.role in ['administrateur', 'coordinateur'] or user.is_superuser or user.is_staff:
            return MissionCandidature.objects.all().select_related('mission', 'benevole', 'benevole__utilisateur')
        if hasattr(user, 'benevole'):
            return MissionCandidature.objects.filter(benevole=user.benevole).select_related('mission')
        return MissionCandidature.objects.none()

    def perform_create(self, serializer):
        user = self.request.user if (self.request.user and self.request.user.is_authenticated) else None
        benevole = None
        if user and hasattr(user, 'benevole'):
            benevole = user.benevole
        elif not user:
            applicant_email = self.request.data.get('applicant_email')
            applicant_name = self.request.data.get('applicant_name', 'Bénévole')
            applicant_phone = self.request.data.get('applicant_phone', '')
            if applicant_email:
                from accounts.models import CustomUser
                from volunteers.models import Benevole
                import time
                username = applicant_email.split('@')[0].lower().replace('.', '_')
                user_obj, _ = CustomUser.objects.get_or_create(
                    email=applicant_email,
                    defaults={
                        'username': f"{username}_{int(time.time())}",
                        'first_name': applicant_name.split()[0] if applicant_name else '',
                        'last_name': ' '.join(applicant_name.split()[1:]) if applicant_name else '',
                        'phone': applicant_phone,
                        'role': 'benevole',
                        'is_approved': False,
                    }
                )
                benevole, _ = Benevole.objects.get_or_create(utilisateur=user_obj, defaults={'statut': False})

        if not benevole and serializer.validated_data.get('benevole'):
            benevole = serializer.validated_data.get('benevole')

        serializer.save(benevole=benevole, statut='en_attente')

    @action(detail=True, methods=['post'], permission_classes=[IsAdminOrCoordinator])
    def validate(self, request, pk=None):
        cand = self.get_object()
        cand.statut = 'validee'
        cand.notes_coordination = request.data.get('notes', cand.notes_coordination)
        cand.save()
        return Response({'status': 'validee', 'message': f'Candidature de {cand.benevole} validée pour {cand.mission.titre}.'})

    @action(detail=True, methods=['post'], permission_classes=[IsAdminOrCoordinator])
    def reject(self, request, pk=None):
        cand = self.get_object()
        cand.statut = 'refusee'
        cand.notes_coordination = request.data.get('notes', cand.notes_coordination)
        cand.save()
        return Response({'status': 'refusee', 'message': f'Candidature refusée.'})

    @action(detail=True, methods=['post'], permission_classes=[IsAdminOrCoordinator])
    def complete(self, request, pk=None):
        cand = self.get_object()
        raw_h = request.data.get('heures') or request.data.get('heures_validees') or 10
        heures = int(raw_h)
        cand.statut = 'terminee'
        cand.heures_validees = heures
        cand.save()
        return Response({
            'status': 'terminee',
            'heures_validees': heures,
            'message': f'Mission marquée accomplie avec {heures}h certifiées pour {cand.benevole}.'
        })

    @action(detail=True, methods=['get'], permission_classes=[AllowAny])
    def attestation(self, request, pk=None):
        """Génère l'attestation PDF officielle d'engagement communautaire pour cette candidature."""
        from reports.generators import build_volunteer_certificate_pdf
        cand = self.get_object()
        pdf_buffer = build_volunteer_certificate_pdf(cand)
        resp = HttpResponse(pdf_buffer.read(), content_type='application/pdf')
        resp['Content-Disposition'] = f'inline; filename="Attestation_Benevolat_RoBomed_{cand.id}.pdf"'
        return resp

