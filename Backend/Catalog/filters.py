import django_filters
from django.db.models import Q

from .models import Product, Marketplace


class ProductFilter(django_filters.FilterSet):
    search = django_filters.CharFilter(method='filter_search')
    category = django_filters.NumberFilter(field_name='sub_category__category')
    min_price = django_filters.NumberFilter(field_name='min_price', lookup_expr='gte')
    max_price = django_filters.NumberFilter(field_name='min_price', lookup_expr='lte')

    class Meta:
        model = Product
        fields = {
            'id': ['exact', 'in'],
            'brand_name': ['exact', 'in'],
            'sub_category': ['exact', 'in'],
        }

    def filter_search(self, queryset, name, value):
        # SQLite's icontains is case-insensitive only for ASCII, so also try a capitalized variant
        # to make Cyrillic queries like "чехол" match "Чехол".
        value = value.strip()
        if not value:
            return queryset
        return queryset.filter(
            Q(name__icontains=value)
            | Q(name__icontains=value.capitalize())
            | Q(name__icontains=value.lower())
            | Q(brand_name__name__icontains=value)
        )


class MarketplaceFilter(django_filters.FilterSet):
    class Meta:
        model = Marketplace
        fields = {
            'price': ['gte', 'lte'],
        }
