from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import CertificatViewSet, VerificationView

router = DefaultRouter()
router.register('', CertificatViewSet, basename='certificat')

urlpatterns = [
    path('verifier/<str:code>/', VerificationView.as_view(), name='certificat-verifier'),
] + router.urls
