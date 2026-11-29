from rest_framework.viewsets import ModelViewSet
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
import secrets
from django.utils import timezone
from .models import Don
from .serializers import DonSerializer
from accounts.permissions import IsAdminOrCoordinator, is_staff_member


def generate_reference() -> str:
    """Référence unique générée côté serveur, ex. RBM-20261129-4F9A2C."""
    return f"RBM-{timezone.now():%Y%m%d}-{secrets.token_hex(3).upper()}"


class DonViewSet(ModelViewSet):
    """
    Gestion sécurisée des dons :
    - Enregistrement d'un don ouvert à tous (create).
    - Consultation de ses propres dons par un donateur authentifié.
    - Consultation globale et gestion des reçus réservées aux administrateurs/coordinateurs.
    """
    queryset = Don.objects.all().order_by('-date_don')
    serializer_class = DonSerializer

    def get_permissions(self):
        if self.action == 'create':
            return [AllowAny()]
        if self.action in ['list', 'retrieve', 'recu']:
            return [IsAuthenticated()]
        return [IsAdminOrCoordinator()]

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Don.objects.none()
        my_only = self.request.query_params.get('my') == 'true' or self.request.query_params.get('personal') == 'true'
        if is_staff_member(user) and not my_only:
            return Don.objects.all().order_by('-date_don')
        # Un donateur ne voit que les dons rattachés à son compte. L'email saisi dans le
        # formulaire n'est pas vérifié : il ne doit jamais servir à accorder un accès.
        return Don.objects.filter(donateur=user).order_by('-date_don')

    def perform_create(self, serializer):
        user = self.request.user if (self.request.user and self.request.user.is_authenticated) else None
        if is_staff_member(user):
            # Saisie manuelle par l'équipe : le donateur est celui choisi (ou aucun), pas l'admin.
            extra = {'donateur': serializer.validated_data.get('donateur')}
            if not serializer.validated_data.get('reference'):
                extra['reference'] = generate_reference()
        else:
            # Public : donateur, référence et statut sont imposés par le serveur (champs en lecture seule).
            extra = {'donateur': user, 'reference': generate_reference(), 'statut': 'en_attente'}

        don = serializer.save(**extra)

        # Si le don est confirmé, mettre à jour la collecte de la campagne et envoyer le reçu fiscal par email
        if don.statut == 'confirme':
            if don.campagne:
                self.update_campagne_collecte(don.campagne)
            from backend.emails import send_donation_receipt_email
            send_donation_receipt_email(don)

    def perform_update(self, serializer):
        old_statut = serializer.instance.statut
        old_campagne = serializer.instance.campagne
        don = serializer.save()
        if don.campagne:
            self.update_campagne_collecte(don.campagne)
        if old_campagne and old_campagne != don.campagne:
            self.update_campagne_collecte(old_campagne)
        if old_statut != 'confirme' and don.statut == 'confirme':
            from backend.emails import send_donation_receipt_email
            send_donation_receipt_email(don)

    def update_campagne_collecte(self, campagne):
        from django.db.models import Sum
        total = Don.objects.filter(campagne=campagne, statut='confirme').aggregate(total=Sum('montant'))['total'] or 0
        campagne.collecte = total
        campagne.save(update_fields=['collecte'])

    @action(detail=True, methods=['get'], permission_classes=[IsAuthenticated])
    def recu(self, request, pk=None):
        """Génère et télécharge le reçu fiscal PDF officiel pour ce don (accès sécurisé propriétaire ou admin)."""
        from django.http import HttpResponse
        from reports.generators import build_tax_receipt_pdf

        # get_queryset limite déjà un non-membre de l'équipe à ses propres dons (404 sinon).
        don = self.get_object()
        if don.statut != 'confirme':
            return Response(
                {'error': "Le reçu fiscal n'est disponible qu'une fois le don confirmé."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        pdf_buffer = build_tax_receipt_pdf(don)
        response = HttpResponse(pdf_buffer.read(), content_type='application/pdf')
        response['Content-Disposition'] = f'inline; filename="Recu_Fiscal_{don.reference}.pdf"'
        return response

