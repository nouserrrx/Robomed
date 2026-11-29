from django.apps import AppConfig


class CertificatsConfig(AppConfig):
    name = 'certificats'

    def ready(self):
        from . import checks  # noqa: F401  (enregistre la vérification de PUBLIC_SITE_URL)
