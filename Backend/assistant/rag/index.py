"""Vector index over the product catalog.

Built by `python manage.py build_rag_index` and stored as a .npz file next to the app.
2k products x 1024 dims is ~8 MB, so a brute-force cosine search in numpy is plenty fast.
"""
import threading

import numpy as np
from django.conf import settings
from django.db.models import Min

from Catalog.models import Product
from .query import keywords

DESCRIPTION_CHARS = 600
KEYWORD_WEIGHT = 0.15

_lock = threading.Lock()
_index = None


def product_document(product):
    """Text that represents a product for embedding."""
    parts = [product.name]
    if product.sub_category_id:
        parts.append(f"Категория: {product.sub_category.name}")
    if product.brand_name_id:
        parts.append(f"Бренд: {product.brand_name.name}")
    if product.description:
        parts.append(product.description[:DESCRIPTION_CHARS])
    return "\n".join(parts)


def catalog_queryset():
    return (
        Product.objects.select_related("sub_category", "brand_name")
        .annotate(min_price=Min("marketplaces__price"))
        .order_by("id")
    )


def normalize(vectors):
    vectors = np.asarray(vectors, dtype=np.float32)
    norms = np.linalg.norm(vectors, axis=1, keepdims=True)
    return vectors / np.maximum(norms, 1e-8)


def save_index(ids, vectors, path=None):
    np.savez_compressed(path or settings.RAG_INDEX_PATH, ids=np.asarray(ids, dtype=np.int64), vectors=normalize(vectors))
    reset()


def reset():
    global _index
    with _lock:
        _index = None


class Index:
    def __init__(self, ids, vectors):
        self.ids = ids
        self.vectors = vectors
        # Metadata used for filtering and for the prompt; refreshed together with the vectors.
        self.products = {}
        for p in catalog_queryset().filter(id__in=ids.tolist()):
            self.products[p.id] = {
                "id": p.id,
                "name": p.name,
                "price": float(p.min_price) if p.min_price is not None else None,
                "category": p.sub_category.name if p.sub_category_id else "",
                "brand": p.brand_name.name if p.brand_name_id else "",
                "description": (p.description or "")[:300],
                "name_lower": p.name.lower(),
            }

    def search(self, query_vector, query_text="", k=8, min_price=None, max_price=None):
        query_vector = normalize([query_vector])[0]
        scores = self.vectors @ query_vector

        terms = keywords(query_text)
        results = []
        for i in np.argsort(-scores)[: max(k * 25, 200)]:
            product = self.products.get(int(self.ids[i]))
            if not product:
                continue
            price = product["price"]
            if min_price is not None and (price is None or price < min_price):
                continue
            if max_price is not None and (price is None or price > max_price):
                continue
            score = float(scores[i])
            if terms:
                hits = sum(1 for t in terms if t in product["name_lower"])
                score += KEYWORD_WEIGHT * hits / len(terms)
            results.append((score, product))

        results.sort(key=lambda r: r[0], reverse=True)
        return [p for _, p in results[:k]]


def get_index():
    """Lazily loads the index; returns None if it hasn't been built yet."""
    global _index
    with _lock:
        if _index is None:
            path = settings.RAG_INDEX_PATH
            if not path.exists():
                return None
            data = np.load(path)
            _index = Index(data["ids"], data["vectors"])
        return _index
