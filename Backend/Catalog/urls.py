from rest_framework.routers import DefaultRouter
from django.urls import path, include
from .views import ProductViewSet, MarketplaceViewSet, FavoriteViewSet, ReviewViewSet, SubCategoryViewSet

router = DefaultRouter()
router.register(r'products', ProductViewSet, basename='product')
router.register(r'categories', SubCategoryViewSet, basename='category')
router.register(r'marketplaces', MarketplaceViewSet)
router.register(r'favorites', FavoriteViewSet)
router.register(r'reviews', ReviewViewSet)

urlpatterns = [
    path('', include(router.urls)),
]
