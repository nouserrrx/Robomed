from django.conf import settings
from django.core.checks import Warning, register


@register(deploy=True)
def public_site_url_check(app_configs, **kwargs):
    """En production, un QR code pointant vers localhost rendrait les certificats invérifiables."""
    url = getattr(settings, 'PUBLIC_SITE_URL', '')
    if not settings.DEBUG and ('localhost' in url or '127.0.0.1' in url or not url.startswith('https://')):
        return [Warning(
            f"PUBLIC_SITE_URL vaut « {url} » : les QR codes des certificats ne seront pas vérifiables.",
            hint="Définissez PUBLIC_SITE_URL=https://votre-domaine dans .env avant d'émettre des certificats.",
            id='certificats.W001',
        )]
    return []
