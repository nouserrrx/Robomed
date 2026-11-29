from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.viewsets import GenericViewSet

from accounts.models import IncidentLog
from accounts.permissions import IsSuperAdmin
from .models import Certificat
from .pdf import build_certificate_pdf
from .serializers import CertificatSerializer, VerificationSerializer
from .services import emettre_engagement, revoquer


def pdf_response(certificat: Certificat) -> HttpResponse:
    response = HttpResponse(build_certificate_pdf(certificat).read(), content_type='application/pdf')
    response['Content-Disposition'] = f'inline; filename="Certificat_{certificat.numero}.pdf"'
    return response


class CertificatViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, GenericViewSet):
    """Registre des certificats, réservé aux superadmins (les certificats portent la signature de la
    Présidente). Un certificat ne se supprime pas : il se révoque."""
    queryset = Certificat.objects.select_related('emis_par')
    serializer_class = CertificatSerializer
    permission_classes = [IsSuperAdmin]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        certificat, cree = emettre_engagement(serializer.validated_data['membre'], request.user)
        if cree:
            IncidentLog.objects.create(level='INFO', source='CERTIFICAT', user=request.user,
                                       message=f"Certificat {certificat.numero} émis pour {certificat.titulaire_nom}")
        return Response(self.get_serializer(certificat).data,
                        status=status.HTTP_201_CREATED if cree else status.HTTP_200_OK)

    @action(detail=True, methods=['get'])
    def pdf(self, request, pk=None):
        return pdf_response(self.get_object())

    @action(detail=True, methods=['post'])
    def revoquer(self, request, pk=None):
        certificat = revoquer(self.get_object(), str(request.data.get('motif', '')))
        IncidentLog.objects.create(level='WARNING', source='CERTIFICAT', user=request.user,
                                   message=f"Certificat {certificat.numero} révoqué")
        return Response(self.get_serializer(certificat).data)


class VerificationView(APIView):
    """Vérification publique d'un certificat par son code (lien du QR code)."""
    permission_classes = [AllowAny]

    def get(self, request, code):
        certificat = get_object_or_404(Certificat, code__iexact=code.strip())
        return Response(VerificationSerializer(certificat).data)
