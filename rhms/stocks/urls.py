from rest_framework.routers import DefaultRouter
from .views import ProduitViewSet, StockViewSet, MouvementStockViewSet

router = DefaultRouter()
router.register('produits', ProduitViewSet)
router.register('stocks', StockViewSet)
router.register('mouvements', MouvementStockViewSet)
router.register('', StockViewSet, basename='stock-root')

urlpatterns = router.urls
