import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard';
import EmptyState from '../components/EmptyState';
import { useFavorites } from '../context/FavoritesContext';
import { getFavoriteProducts } from '../lib/api';
import { pluralize } from '../lib/format';

export default function Favorites() {
  const { userId, ids, ready } = useFavorites();
  const [products, setProducts] = useState(null);

  useEffect(() => {
    getFavoriteProducts(userId)
      .then(setProducts)
      .catch((err) => {
        console.error(err);
        setProducts([]);
      });
  }, [userId]);

  // Hide items the user un-liked on this page without refetching.
  const visible = ready ? products?.filter((p) => ids.has(p.id)) : undefined;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Избранное</h1>
      {visible && visible.length > 0 && (
        <p className="mt-1.5 text-sm text-muted">
          {visible.length} {pluralize(visible.length, ['товар', 'товара', 'товаров'])}
        </p>
      )}

      <div className="mt-8">
        {visible === undefined ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)}
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={Heart}
            title="Здесь пока пусто"
            text="Нажимайте на сердечко у товаров, чтобы сохранить их и вернуться к ним позже."
            action={
              <Link to="/catalog" className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover">
                Перейти в каталог
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {visible.map((p, i) => <ProductCard key={p.id} product={p} eager={i < 8} />)}
          </div>
        )}
      </div>
    </div>
  );
}
