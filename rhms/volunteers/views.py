from rest_framework.viewsets import ModelViewSet
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
import time
from .models import Benevole
from .serializers import BenevoleSerializer
from accounts.permissions import IsAdminOrCoordinator, is_staff_member


class BenevoleViewSet(ModelViewSet):
    """
    Gestion des candidatures et dossiers de bénévoles :
    - Dépôt de candidature ouvert à tous (create).
    - Consultation de son dossier par un bénévole authentifié.
    - Consultation globale, validation et gestion réservées aux coordinateurs/administrateurs.
    """
    queryset = Benevole.objects.all().order_by('-date_inscription')
    serializer_class = BenevoleSerializer

    def get_permissions(self):
        if self.action == 'create':
            return [AllowAny()]
        if self.action in ['list', 'retrieve']:
            return [IsAuthenticated()]
        return [IsAdminOrCoordinator()]

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Benevole.objects.none()
        if is_staff_member(user):
            return Benevole.objects.all().order_by('-date_inscription')
        return Benevole.objects.filter(utilisateur=user)

    def perform_create(self, serializer):
        from accounts.models import CustomUser
        from rest_framework.exceptions import ValidationError

        request_user = self.request.user if (self.request.user and self.request.user.is_authenticated) else None

        applicant_email = (serializer.validated_data.pop('applicant_email', None) or '').strip()
        applicant_name = serializer.validated_data.pop('applicant_name', None) or ''
        applicant_phone = serializer.validated_data.pop('applicant_phone', None) or ''
        requested_user = serializer.validated_data.pop('utilisateur', None)

        if is_staff_member(request_user) and requested_user:
            # L'équipe peut créer un dossier pour un compte existant.
            user = requested_user
        elif request_user:
            # Un utilisateur connecté ne peut postuler que pour lui-même.
            user = request_user
        else:
            # Candidature sans compte : on crée un nouveau compte, jamais on ne réutilise un existant
            # (sinon n'importe qui pourrait rattacher une candidature au compte d'autrui).
            if not applicant_email:
                raise ValidationError({'applicant_email': "L'email du candidat est requis."})
            if CustomUser.objects.filter(email__iexact=applicant_email).exists():
                raise ValidationError({'applicant_email': "Un compte existe déjà avec cette adresse email. Veuillez vous connecter pour postuler."})
            username = applicant_email.split('@')[0].lower().replace('.', '_')
            name_parts = applicant_name.split()
            user = CustomUser.objects.create(
                email=applicant_email,
                username=f"{username}_{int(time.time())}",
                first_name=name_parts[0] if name_parts else '',
                last_name=' '.join(name_parts[1:]),
                phone=applicant_phone,
                role='benevole',
                is_approved=False,
            )

        if Benevole.objects.filter(utilisateur=user).exists():
            raise ValidationError({'detail': "Une candidature bénévole existe déjà pour ce compte."})

        serializer.save(utilisateur=user, statut=False)

    @action(detail=True, methods=['post'], permission_classes=[IsAdminOrCoordinator])
    def approve(self, request, pk=None):
        benevole = self.get_object()
        benevole.statut = True
        benevole.save()
        if benevole.utilisateur:
            u = benevole.utilisateur
            u.is_approved = True
            # Protection contre la rétrogradation de privilèges
            if u.role not in ['administrateur', 'superadmin', 'coordinateur'] and not u.is_superuser and not u.is_staff:
                u.role = 'benevole'
            token = None
            if not u.has_usable_password() or not u.password:
                from accounts.views import reset_signer
                token = reset_signer.sign(f"{u.id}:{u.password[-12:]}")
            u.save()
            from backend.emails import send_volunteer_approval_email
            send_volunteer_approval_email(benevole, activation_token=token)
        return Response({'status': 'approved', 'message': 'Candidature approuvée avec succès.'})

    @action(detail=True, methods=['post'], permission_classes=[IsAdminOrCoordinator])
    def reject(self, request, pk=None):
        benevole = self.get_object()
        benevole.statut = False
        benevole.save()
        return Response({'status': 'rejected', 'message': 'Candidature refusée ou désactivée.'})

