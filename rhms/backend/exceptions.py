"""Gestionnaire d'exceptions de l'API : erreurs métier Django → réponses HTTP propres (au lieu de 500)."""
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import ProtectedError
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler


def api_exception_handler(exc, context):
    if isinstance(exc, DjangoValidationError):
        data = exc.message_dict if hasattr(exc, 'error_dict') else {'error': exc.messages}
        return Response(data, status=status.HTTP_400_BAD_REQUEST)
    if isinstance(exc, ProtectedError):
        return Response(
            {'error': "Suppression impossible : cet élément est référencé par un historique "
                      "(mouvements de stock, distributions…) qui doit être conservé."},
            status=status.HTTP_409_CONFLICT,
        )
    return drf_exception_handler(exc, context)
