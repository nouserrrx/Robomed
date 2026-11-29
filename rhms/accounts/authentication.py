from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed
from django.core.signing import TimestampSigner, BadSignature, SignatureExpired
from .models import CustomUser

signer = TimestampSigner()


def generate_user_token(user):
    """Génère un jeton cryptographiquement signé avec horodatage (valide 30 jours ou jusqu'au changement de mot de passe/rôle)."""
    pwd_fingerprint = (user.password or '')[-10:] if user.password else 'nopwd'
    return f"bearer-v2:{signer.sign(f'{user.id}:{user.role}:{pwd_fingerprint}')}"


class SimpleTokenAuthentication(BaseAuthentication):
    """
    Authentification sécurisée par jeton signé avec horodatage et invalidation automatique
    en cas de changement de mot de passe ou de modification des privilèges.
    """
    def authenticate_header(self, request):
        # Sans cet en-tête, DRF répond 403 au lieu de 401 pour un jeton invalide ou révoqué,
        # et le frontend (qui se déconnecte sur 401) garderait un jeton mort.
        return 'Bearer realm="api"'

    def authenticate(self, request):
        auth_header = request.headers.get('Authorization')
        if not auth_header:
            return None
        
        parts = auth_header.split()
        if len(parts) != 2 or parts[0].lower() != 'bearer':
            return None
        
        token = parts[1]

        # Vérification des tokens sécurisés signés V2 (Horodatés, Signés et à Révocation Active)
        if token.startswith('bearer-v2:'):
            raw_token = token.replace('bearer-v2:', '')
            try:
                # Valide pendant 30 jours (2 592 000 secondes)
                value = signer.unsign(raw_token, max_age=2592000)
                token_parts = value.split(':')
                user_id = token_parts[0]
                token_role = token_parts[1] if len(token_parts) > 1 else None
                token_pwd = token_parts[2] if len(token_parts) > 2 else None

                user = CustomUser.objects.get(id=int(user_id))
                
                if not user.is_active or not user.statut:
                    raise AuthenticationFailed('Compte utilisateur désactivé.')
                
                if not user.is_approved and not user.is_superuser:
                    raise AuthenticationFailed("Compte utilisateur en attente d'approbation administrateur.")

                # Invalidation si le rôle a été modifié
                if token_role and user.role != token_role:
                    raise AuthenticationFailed('Jeton révoqué suite à la mise à jour des privilèges.')

                # Invalidation si le mot de passe a changé
                current_pwd = (user.password or '')[-10:] if user.password else 'nopwd'
                if token_pwd and current_pwd != token_pwd:
                    raise AuthenticationFailed('Jeton révoqué suite au changement de mot de passe.')
                    
                return (user, None)
            except (BadSignature, SignatureExpired, ValueError, CustomUser.DoesNotExist):
                raise AuthenticationFailed('Jeton de session invalide ou expiré.')
        
        return None
