import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import FavoriteButton from './FavoriteButton';
import { averageRating, formatPrice } from '../lib/format';
import { categoryMeta } from '../lib/categories';

export default function ProductCard({ product, compact = false, eager = false }) {
  const { id, name, image_url, marketplaces = [], reviews = [], sub_category } = product;
  const price = product.min_price ?? marketplaces[0]?.price;
  const offers = marketplaces.length;
  const rating = averageRating(reviews);

  return (
    <Link
      to={`/product/${id}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition duration-200 hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-[0_12px_40px_-12px] hover:shadow-brand/25"
    >
      <div className={`relative shrink-0 overflow-hidden border-b border-line bg-white ${compact ? 'aspect-[4/3]' : 'aspect-square'}`}>
        <img
          src={image_url}
          alt={name}
          loading={eager ? 'eager' : 'lazy'}
          className="absolute inset-0 size-full object-contain p-5 transition duration-300 group-hover:scale-105"
        />
        <FavoriteButton productId={id} className="absolute right-2.5 top-2.5" />
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        {sub_category?.name && !compact && (
          <span className="text-xs font-medium text-subtle">{categoryMeta(sub_category.name).label}</span>
        )}
        <h3 className="line-clamp-2 text-sm font-medium leading-snug text-fg">{name}</h3>
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <div>
            {offers > 1 && <span className="block text-xs text-subtle">от</span>}
            <span className="text-lg font-semibold tracking-tight">{formatPrice(price)}</span>
          </div>
          {rating !== null && (
            <span className="flex items-center gap-1 text-xs text-muted">
              <Star className="size-3.5 fill-amber-400 text-amber-400" />
              {rating.toFixed(1)}
            </span>
          )}
        </div>
        {offers > 0 && !compact && (
          <span className="text-xs text-subtle">
            {offers === 1 ? marketplaces[0].name : `${offers} предложения`}
          </span>
        )}
      </div>
    </Link>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="skeleton aspect-square" />
      <div className="space-y-3 p-4">
        <div className="skeleton h-3 w-1/3 rounded" />
        <div className="skeleton h-4 w-full rounded" />
        <div className="skeleton h-4 w-2/3 rounded" />
        <div className="skeleton h-5 w-1/2 rounded" />
      </div>
    </div>
  );
}
