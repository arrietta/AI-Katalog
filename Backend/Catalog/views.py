import uuid

from django.db.models import Min, Count
from django.middleware.csrf import get_token
from django.http import JsonResponse
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .filters import ProductFilter
from .models import Product, Marketplace, Favorite, Review, SubCategory
from .pagination import CustomPageNumberPagination
from .serializers import (
    ProductSerializer, MarketplaceSerializer, FavoriteSerializer, ReviewSerializer, SubCategorySerializer,
)


def get_csrf_token(request):
    token = get_token(request)
    return JsonResponse({'csrfToken': token})


def identification(request):
    unique_id = request.COOKIES.get('unique_id')
    if not unique_id:
        unique_id = str(uuid.uuid4())
        response = JsonResponse({'unique_id': unique_id})
        response.set_cookie('unique_id', unique_id, max_age=60 * 60 * 24 * 365)
        return response
    return JsonResponse({'unique_id': unique_id})


def product_queryset():
    return (
        Product.objects
        .select_related('brand_name', 'sub_category__category')
        .prefetch_related('marketplaces', 'reviews', 'specifications')
        .annotate(min_price=Min('marketplaces__price'))
    )


class ProductViewSet(viewsets.ModelViewSet):
    serializer_class = ProductSerializer
    pagination_class = CustomPageNumberPagination
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_class = ProductFilter
    ordering_fields = ['min_price', 'name', 'popularity', 'like_count']
    ordering = ['-popularity', 'id']

    def get_queryset(self):
        return product_queryset()


class SubCategoryViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = SubCategorySerializer
    pagination_class = None

    def get_queryset(self):
        return (
            SubCategory.objects
            .select_related('category')
            .annotate(product_count=Count('product'))
            .filter(product_count__gt=0)
            .order_by('-product_count')
        )


class MarketplaceViewSet(viewsets.ModelViewSet):
    queryset = Marketplace.objects.select_related('product').all()
    serializer_class = MarketplaceSerializer


class FavoriteViewSet(viewsets.ModelViewSet):
    queryset = Favorite.objects.all()
    serializer_class = FavoriteSerializer

    def get_queryset(self):
        return Favorite.objects.filter(user=self.request.query_params.get('user'))

    @action(detail=False, methods=['get'], url_path='get-id')
    def get_favorite_id(self, request):
        product_id = request.query_params.get('product_id')
        user = request.query_params.get('user')

        if not product_id or not user:
            return Response({"detail": "product_id and user required"}, status=400)

        try:
            favorite = Favorite.objects.get(product_id=product_id, user=user)
            return Response({'id': favorite.id})
        except Favorite.DoesNotExist:
            return Response({'detail': 'Not found'}, status=404)

    @action(detail=False, methods=['get'], url_path='list')
    def get_favorite_list(self, request):
        user = request.query_params.get('user')

        if not user:
            return Response({"detail": "user required"}, status=status.HTTP_400_BAD_REQUEST)

        products = product_queryset().filter(favorited_by__user=user)
        serialized = ProductSerializer(products, many=True).data
        return Response({'products': serialized})

    @action(detail=False, methods=['get'], url_path='ids')
    def get_favorite_ids(self, request):
        user = request.query_params.get('user')
        if not user:
            return Response({"detail": "user required"}, status=status.HTTP_400_BAD_REQUEST)
        ids = Favorite.objects.filter(user=user).values_list('product_id', flat=True)
        return Response({'ids': list(ids)})

    @action(detail=False, methods=['post'], url_path='toggle')
    def toggle(self, request):
        user = request.data.get('user')
        product_id = request.data.get('product')
        if not user or not product_id:
            return Response({"detail": "user and product required"}, status=status.HTTP_400_BAD_REQUEST)
        if not Product.objects.filter(id=product_id).exists():
            return Response({"detail": "product not found"}, status=status.HTTP_404_NOT_FOUND)

        deleted, _ = Favorite.objects.filter(user=user, product_id=product_id).delete()
        if deleted:
            return Response({'liked': False})
        Favorite.objects.create(user=user, product_id=product_id)
        return Response({'liked': True}, status=status.HTTP_201_CREATED)


class ReviewViewSet(viewsets.ModelViewSet):
    queryset = Review.objects.all()
    serializer_class = ReviewSerializer
