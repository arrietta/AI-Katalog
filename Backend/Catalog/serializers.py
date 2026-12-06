from rest_framework import serializers
from .models import Product, Marketplace, Favorite, Review, Specification, Brand, SubCategory, Category


class MarketplaceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Marketplace
        fields = '__all__'

    def to_representation(self, instance):
        rep = super().to_representation(instance)
        if isinstance(rep.get('link'), str):
            rep['link'] = rep['link'].strip('"')
        return rep


class ReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = '__all__'


class SpecificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Specification
        fields = ['key', 'value']


class BrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = ['id', 'name']


class SubCategorySerializer(serializers.ModelSerializer):
    category = serializers.SlugRelatedField(slug_field='name', read_only=True)
    product_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = SubCategory
        fields = ['id', 'name', 'category', 'product_count']


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name']


class ProductSerializer(serializers.ModelSerializer):
    marketplaces = serializers.SerializerMethodField()
    reviews = ReviewSerializer(many=True, read_only=True)
    specifications = SpecificationSerializer(many=True, read_only=True)
    brand_name = BrandSerializer(read_only=True)
    sub_category = SubCategorySerializer(read_only=True)
    min_price = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            'id', 'name', 'popularity', 'like_count', 'marketplaces', 'reviews', 'min_price',
            'description', 'sub_category', 'brand_name', 'image_url', 'specifications'
        ]

    def get_marketplaces(self, obj):
        marketplaces = sorted(obj.marketplaces.all(), key=lambda m: m.price)
        return MarketplaceSerializer(marketplaces, many=True).data

    def get_min_price(self, obj):
        if hasattr(obj, 'min_price'):
            return obj.min_price
        prices = [m.price for m in obj.marketplaces.all()]
        return min(prices) if prices else None


class FavoriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Favorite
        fields = '__all__'
