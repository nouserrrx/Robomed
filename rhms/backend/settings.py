from pathlib import Path
from decouple import Csv, config
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

# ── Mode et secrets ──
# Par défaut, on démarre en mode production (sûr). Le développement local active DEBUG=True dans .env.
DEBUG = config('DEBUG', default=False, cast=bool)

SECRET_KEY = config('SECRET_KEY', default='')
if not SECRET_KEY:
    if not DEBUG:
        raise ImproperlyConfigured("SECRET_KEY doit être défini (variable d'environnement ou .env) en production.")
    SECRET_KEY = 'django-insecure-dev-only-key'
elif not DEBUG and (SECRET_KEY.startswith('django-insecure') or 'change-me' in SECRET_KEY or len(SECRET_KEY) < 50):
    raise ImproperlyConfigured(
        "SECRET_KEY de production trop faible ou laissée par défaut. Générez-en une : "
        "python -c \"from django.core.management.utils import get_random_secret_key as g; print(g())\""
    )

ALLOWED_HOSTS = config('ALLOWED_HOSTS', default='localhost,127.0.0.1', cast=Csv())

# ── CORS / CSRF ──
CORS_ALLOW_ALL_ORIGINS = config('CORS_ALLOW_ALL_ORIGINS', default=False, cast=bool)
CORS_ALLOWED_ORIGINS = config('CORS_ALLOWED_ORIGINS', default='http://localhost:5173,http://127.0.0.1:5173', cast=Csv())
# Origines autorisées à soumettre des formulaires (admin Django derrière le proxy), ex. https://robomed.org
CSRF_TRUSTED_ORIGINS = config('CSRF_TRUSTED_ORIGINS', default='', cast=Csv())

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework',
    'corsheaders',
    'django_filters',
    'accounts',
    'projects',
    'donations',
    'beneficiaries',
    'volunteers',
    'campaigns',
    'stocks',
    'distributions',
    'news',
    'gallery',
    'reports',
    'contacts',
    'certificats',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'backend.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'backend.wsgi.application'

import dj_database_url

DATABASE_URL = config('DATABASE_URL', default=None)
if DATABASE_URL:
    DATABASES = {
        'default': dj_database_url.config(
            default=DATABASE_URL,
            conn_max_age=600,
            conn_health_checks=True,
        )
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }
    }

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]

LANGUAGE_CODE = 'fr-fr'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

AUTH_USER_MODEL = 'accounts.CustomUser'

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'accounts.authentication.SimpleTokenAuthentication',
        'rest_framework.authentication.SessionAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticatedOrReadOnly',
    ],
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        # Un visiteur fait plusieurs appels API par page : 100/jour bloquait de vrais visiteurs.
        'anon': config('THROTTLE_ANON', default='2000/day'),
        'user': config('THROTTLE_USER', default='10000/day'),
        'contact': '5/minute',
    },
    # Nombre de proxys de confiance devant Django (nginx = 1 ; + CDN/terminaison TLS en amont = 2).
    # DRF prend alors l'IP ajoutée par notre proxy dans X-Forwarded-For et ignore les valeurs
    # injectées par le client : sans ce réglage, un en-tête falsifié contournait le throttling.
    'NUM_PROXIES': config('NUM_PROXIES', default=1, cast=int),
    'DEFAULT_FILTER_BACKENDS': [
        'django_filters.rest_framework.DjangoFilterBackend',
    ],
    # Convertit les ValidationError Django (règles métier des modèles) en 400 et ProtectedError en 409.
    'EXCEPTION_HANDLER': 'backend.exceptions.api_exception_handler',
}

# ── Email Configuration (SMTP & Notifications) ──
EMAIL_BACKEND = config(
    'DJANGO_EMAIL_BACKEND',
    default='django.core.mail.backends.smtp.EmailBackend' if config('EMAIL_HOST_USER', default=None) else 'django.core.mail.backends.console.EmailBackend'
)
EMAIL_HOST = config('EMAIL_HOST', default='smtp.gmail.com')
EMAIL_PORT = config('EMAIL_PORT', default=587, cast=int)
EMAIL_USE_TLS = config('EMAIL_USE_TLS', default=True, cast=bool)
EMAIL_USE_SSL = config('EMAIL_USE_SSL', default=False, cast=bool)
EMAIL_HOST_USER = config('EMAIL_HOST_USER', default='')
EMAIL_HOST_PASSWORD = config('EMAIL_HOST_PASSWORD', default='')
DEFAULT_FROM_EMAIL = config('DEFAULT_FROM_EMAIL', default='RoBomed <robomedx@gmail.com>')
SERVER_EMAIL = DEFAULT_FROM_EMAIL

# ── Cache (compteurs de throttling) ──
# En production, gunicorn lance plusieurs processus : un cache en mémoire par processus multiplierait
# les limites (10 connexions/min deviendraient 30). On partage donc les compteurs via la base.
# La table est créée par `manage.py createcachetable` (lancé au démarrage du conteneur).
if DEBUG:
    CACHES = {'default': {'BACKEND': 'django.core.cache.backends.locmem.LocMemCache'}}
else:
    CACHES = {'default': {'BACKEND': 'django.core.cache.backends.db.DatabaseCache', 'LOCATION': 'rhms_cache'}}

# ── Sécurité HTTP ──
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = 'DENY'
SECURE_REFERRER_POLICY = 'strict-origin-when-cross-origin'

# HTTPS : à activer (SECURE_SSL=True) dès que le site est servi en HTTPS (nginx-https.conf ou proxy TLS
# en amont). Laisser à False sur un déploiement HTTP, sinon Django redirigerait en boucle vers https.
SECURE_SSL = config('SECURE_SSL', default=False, cast=bool)
if SECURE_SSL:
    # nginx transmet le protocole d'origine ; Django sait ainsi que la requête est en HTTPS.
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SECURE_SSL_REDIRECT = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    # Commencer prudemment (30 jours), puis passer à 31536000 une fois le HTTPS stable.
    SECURE_HSTS_SECONDS = config('SECURE_HSTS_SECONDS', default=2592000, cast=int)
    SECURE_HSTS_INCLUDE_SUBDOMAINS = config('SECURE_HSTS_INCLUDE_SUBDOMAINS', default=False, cast=bool)

# ── Certificats ──
# Adresse publique du site : le QR code des certificats pointe vers {PUBLIC_SITE_URL}/verifier/<code>.
PUBLIC_SITE_URL = config('PUBLIC_SITE_URL', default='http://localhost:5173').rstrip('/')
CERT_SIGNATAIRE_NOM = config('CERT_SIGNATAIRE_NOM', default='Aïcha Baradine')
CERT_SIGNATAIRE_TITRE = config('CERT_SIGNATAIRE_TITRE', default='Présidente & Fondatrice')
CERT_LIEU = config('CERT_LIEU', default='Montréal')

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'
