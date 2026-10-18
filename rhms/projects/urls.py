from rest_framework.routers import DefaultRouter
from .views import ProjetViewSet, MissionViewSet, MissionCandidatureViewSet

router = DefaultRouter()
router.register('projets', ProjetViewSet)
router.register('missions', MissionViewSet)
router.register('candidatures', MissionCandidatureViewSet)
router.register('', ProjetViewSet, basename='projet-root')

urlpatterns = router.urls
