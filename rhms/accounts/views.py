from rest_framework.viewsets import ModelViewSet, GenericViewSet
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.throttling import AnonRateThrottle
from rest_framework.response import Response
from rest_framework import status, mixins
from .models import CustomUser, Profile, IncidentLog, TeamMember
from .serializers import CustomUserSerializer, ProfileSerializer, IncidentLogSerializer, TeamMemberSerializer
from .authentication import generate_user_token
from rest_framework.exceptions import PermissionDenied
from .permissions import (
    ADMIN_ROLES, IsAdmin, IsAdminOrCoordinator, IsAdminOrReadOnly, IsSelfOrAdmin,
    has_admin_rank, is_admin, is_staff_member, is_superadmin,
)


class LoginAnonThrottle(AnonRateThrottle):
    rate = '10/minute'


class PasswordResetThrottle(AnonRateThrottle):
    rate = '10/hour'


# Champs qu'un utilisateur ne peut jamais modifier sur son propre compte.
PRIVILEGED_FIELDS = ('role', 'is_approved', 'is_staff', 'is_superuser', 'statut')


def _validated_password_error(password, user):
    """Retourne la liste des erreurs de validation du mot de passe, ou None."""
    from django.contrib.auth.password_validation import validate_password
    from django.core.exceptions import ValidationError as DjangoValidationError
    try:
        validate_password(password, user)
    except DjangoValidationError as val_err:
        return val_err.messages
    return None


def _single(value):
    """request.data.copy() d'un formulaire multipart renvoie des listes : on garde la première valeur."""
    if isinstance(value, (list, tuple)):
        return value[0] if value else None
    return value


class CustomUserViewSet(ModelViewSet):
    """
    Comptes utilisateurs.
    - Inscription publique (rôle visiteur ou bénévole, approbation requise).
    - Un utilisateur gère son propre profil ; un administrateur gère les comptes de rang inférieur.
    - Seul un super administrateur attribue les rôles administrateurs et gère les comptes administrateurs.
    - Personne ne modifie son propre rôle ni ne supprime son propre compte (anti-verrouillage).
    """
    queryset = CustomUser.objects.all().order_by('-date_creation')
    serializer_class = CustomUserSerializer

    def get_permissions(self):
        if self.action == 'create':
            return [AllowAny()]
        if self.action in ['list', 'destroy']:
            return [IsAdmin()]
        return [IsSelfOrAdmin()]

    def _ensure_can_assign_role(self, role):
        if role in ADMIN_ROLES and not is_superadmin(self.request.user):
            raise PermissionDenied("Seul un super administrateur peut attribuer un rôle administrateur.")

    def _ensure_can_manage(self, target):
        actor = self.request.user
        if target != actor and has_admin_rank(target) and not is_superadmin(actor):
            raise PermissionDenied("Seul un super administrateur peut gérer un compte administrateur.")

    def create(self, request, *args, **kwargs):
        """Crée un utilisateur — rôle forcé et approbation requise pour une inscription publique."""
        data = request.data.copy()
        password = _single(data.pop('password', None))
        by_admin = is_admin(request.user)

        if by_admin:
            self._ensure_can_assign_role(_single(data.get('role')))
        else:
            # Inscription publique : seul visiteur ou bénévole, toujours en attente d'approbation.
            if _single(data.get('role', 'visiteur')) not in ['visiteur', 'benevole']:
                data['role'] = 'visiteur'
            data['is_approved'] = False
            data.pop('statut', None)

        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        if password:
            errors = _validated_password_error(password, user)
            if errors:
                user.delete()
                return Response({'error': errors}, status=status.HTTP_400_BAD_REQUEST)
            user.set_password(password)
            user.save()

        IncidentLog.objects.create(
            level='INFO',
            source='AUTH',
            message=f"Nouvelle inscription : {user.username} ({user.email}) - Rôle: {user.role}",
            user=request.user if by_admin else None
        )
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        """Met à jour un utilisateur en appliquant la hiérarchie des rôles et en hachant le mot de passe."""
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        actor = request.user
        data = request.data.copy()
        password = _single(data.pop('password', None))

        if is_admin(actor):
            self._ensure_can_manage(instance)
            new_role = _single(data.get('role'))
            if new_role and new_role != instance.role:
                if instance == actor:
                    return Response({'error': "Vous ne pouvez pas modifier votre propre rôle."},
                                    status=status.HTTP_400_BAD_REQUEST)
                self._ensure_can_assign_role(new_role)
        else:
            for field in PRIVILEGED_FIELDS:
                data.pop(field, None)

        old_role = instance.role
        serializer = self.get_serializer(instance, data=data, partial=partial)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        if password:
            errors = _validated_password_error(password, user)
            if errors:
                return Response({'error': errors}, status=status.HTTP_400_BAD_REQUEST)
            user.set_password(password)
            user.save()

        if user.role != old_role:
            IncidentLog.objects.create(
                level='WARNING',
                source='AUTH',
                message=f"Rôle de {user.username} modifié : {old_role} → {user.role} (par {actor.username})",
                user=actor,
            )

        return Response(serializer.data)

    def partial_update(self, request, *args, **kwargs):
        kwargs['partial'] = True
        return self.update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance == request.user:
            return Response({'error': "Vous ne pouvez pas supprimer votre propre compte."},
                            status=status.HTTP_400_BAD_REQUEST)
        self._ensure_can_manage(instance)
        IncidentLog.objects.create(
            level='WARNING',
            source='AUTH',
            message=f"Compte supprimé : {instance.username} ({instance.role}) par {request.user.username}",
            user=request.user,
        )
        return super().destroy(request, *args, **kwargs)


class ProfileViewSet(ModelViewSet):
    queryset = Profile.objects.all()
    serializer_class = ProfileSerializer
    permission_classes = [IsSelfOrAdmin]

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Profile.objects.none()
        if is_admin(user):
            return Profile.objects.all()
        return Profile.objects.filter(user=user)


class IncidentLogViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, GenericViewSet):
    """
    Journaux d'incidents et de sécurité :
    - Consultation et création autorisées aux administrateurs/coordinateurs.
    - Toute suppression ou modification est formellement interdite pour préserver l'intégrité de l'audit.
    """
    queryset = IncidentLog.objects.all().order_by('-created_at')
    serializer_class = IncidentLogSerializer
    permission_classes = [IsAdminOrCoordinator]


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([LoginAnonThrottle])
def api_login(request):
    """Point d'entrée de connexion sécurisé avec Throttling anti-brute-force."""
    email = request.data.get('email')
    password = request.data.get('password')

    if not email or not password:
        return Response({'error': 'Email et mot de passe requis'}, status=status.HTTP_400_BAD_REQUEST)

    # Recherche de l'utilisateur par email ou username
    user = CustomUser.objects.filter(email__iexact=email).first()
    if not user:
        user = CustomUser.objects.filter(username=email).first()

    if not user or not user.check_password(password):
        IncidentLog.objects.create(
            level='WARNING',
            source='AUTH',
            message=f"Tentative de connexion échouée pour : {email}"
        )
        return Response({'error': 'Identifiants invalides'}, status=status.HTTP_401_UNAUTHORIZED)

    if not user.is_active or not user.statut:
        return Response({'error': 'Compte utilisateur désactivé.'}, status=status.HTTP_403_FORBIDDEN)

    # Vérifier si le compte est approuvé par l'admin (sauf superusers)
    if not user.is_approved and not user.is_superuser:
        return Response(
            {'error': 'pending_approval', 'message': "Votre compte est en attente d'approbation par l'administrateur."},
            status=status.HTTP_403_FORBIDDEN
        )

    name = f"{user.first_name} {user.last_name}".strip() or user.username
    token = generate_user_token(user)

    IncidentLog.objects.create(
        level='INFO',
        source='AUTH',
        message=f"Connexion réussie : {user.username} ({user.role})",
        user=user
    )

    return Response({
        'token': token,
        'user': {
            'id': user.id,
            'username': user.username,
            'name': name,
            'email': user.email,
            'role': user.role or 'visiteur',
            'is_superuser': user.is_superuser,
        }
    })


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
def api_me(request):
    """Point d'accès retournant les informations vérifiées de l'utilisateur connecté."""
    user = request.user
    if request.method == 'PATCH':
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        password = data.pop('password', None)
        # Le profil personnel ne modifie jamais rôle, approbation ou activation, même pour un admin :
        # ces changements passent par /users/<id>/, qui applique la hiérarchie des rôles.
        for field in PRIVILEGED_FIELDS:
            data.pop(field, None)

        serializer = CustomUserSerializer(user, data=data, partial=True)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        if password:
            pwd_val = _single(password)
            errors = _validated_password_error(pwd_val, user)
            if errors:
                return Response({'error': errors}, status=status.HTTP_400_BAD_REQUEST)
            user.set_password(pwd_val)
            user.save()

    name = f"{user.first_name} {user.last_name}".strip() or user.username
    photo_url = user.photo.url if user.photo else None
    return Response({
        'id': user.id,
        'username': user.username,
        'name': name,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'email': user.email,
        'role': user.role or 'visiteur',
        'phone': user.phone,
        'address': user.address,
        'photo': photo_url,
        'is_approved': user.is_approved,
        'is_staff': user.is_staff,
        'is_superuser': user.is_superuser,
    })


class TeamMemberViewSet(ModelViewSet):
    """
    Gestion des membres de l'équipe RoBomed :
    - Consultation publique (list, retrieve)
    - Modifications réservées aux administrateurs / coordinateurs
    """
    queryset = TeamMember.objects.all()
    serializer_class = TeamMemberSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        if not is_staff_member(self.request.user):
            return qs.filter(actif=True)
        return qs


from django.core.signing import TimestampSigner, BadSignature, SignatureExpired
reset_signer = TimestampSigner(salt='password-reset-salt')


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([PasswordResetThrottle])
def api_password_reset_request(request):
    """Demande de réinitialisation de mot de passe par email protégée par Throttling."""
    email = (request.data.get('email') or '').strip().lower()
    if not email:
        return Response({'error': 'Email requis.'}, status=status.HTTP_400_BAD_REQUEST)

    user = CustomUser.objects.filter(email__iexact=email).first()
    if user and user.is_active:
        token = reset_signer.sign(f"{user.id}:{user.password[-12:]}")
        from backend.emails import send_password_reset_email
        send_password_reset_email(user, token)
        IncidentLog.objects.create(
            level='INFO',
            source='AUTH',
            message=f"Demande de réinitialisation de mot de passe pour {user.email}",
            user=user
        )

    return Response({
        'message': "Si cette adresse est associée à un compte, un email de réinitialisation vous a été envoyé."
    })


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([PasswordResetThrottle])
def api_password_reset_confirm(request):
    """Confirmation et application du nouveau mot de passe sécurisé avec validation stricte."""
    token = (request.data.get('token') or '').strip()
    new_password = (request.data.get('new_password') or '').strip()

    if not token or not new_password:
        return Response({'error': 'Jeton et nouveau mot de passe requis.'}, status=status.HTTP_400_BAD_REQUEST)

    if len(new_password) < 8:
        return Response({'error': 'Le mot de passe doit comporter au moins 8 caractères.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        raw_val = reset_signer.unsign(token, max_age=3600)  # Valide 1 heure
        user_id, pwd_sig = raw_val.split(':', 1)
        user = CustomUser.objects.get(id=int(user_id))

        if user.password[-12:] != pwd_sig:
            return Response({'error': 'Ce jeton a déjà été utilisé ou est obsolète.'}, status=status.HTTP_400_BAD_REQUEST)

        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError as DjangoValidationError
        try:
            validate_password(new_password, user)
        except DjangoValidationError as val_err:
            return Response({'error': val_err.messages}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.save()

        IncidentLog.objects.create(
            level='INFO',
            source='AUTH',
            message=f"Mot de passe réinitialisé avec succès pour {user.email}",
            user=user
        )
        return Response({'message': 'Mot de passe réinitialisé avec succès. Vous pouvez maintenant vous connecter.'})
    except (BadSignature, SignatureExpired, ValueError, CustomUser.DoesNotExist):
        return Response({'error': 'Jeton de réinitialisation invalide ou expiré.'}, status=status.HTTP_400_BAD_REQUEST)

