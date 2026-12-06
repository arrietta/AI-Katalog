import { Heart } from 'lucide-react';
import { useFavorites } from '../context/FavoritesContext';

export default function FavoriteButton({ productId, className = '', withLabel = false }) {
  const { isFavorite, toggle } = useFavorites();
  const liked = isFavorite(productId);

  const onClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggle(productId);
  };

  if (withLabel) {
    return (
      <button
        onClick={onClick}
        aria-pressed={liked}
        className={`inline-flex h-12 items-center justify-center gap-2 rounded-full border px-5 text-sm font-semibold transition ${
          liked
            ? 'border-danger/40 bg-danger/10 text-danger hover:bg-danger/15'
            : 'border-line bg-surface-2 text-fg hover:bg-surface-3'
        } ${className}`}
      >
        <Heart className={`size-4 ${liked ? 'fill-current' : ''}`} />
        {liked ? 'В избранном' : 'В избранное'}
      </button>
    );
  }

  return (
    <button
      onClick={onClick}
      aria-pressed={liked}
      aria-label={liked ? 'Убрать из избранного' : 'Добавить в избранное'}
      className={`grid size-9 place-items-center rounded-full bg-black/5 backdrop-blur transition hover:scale-110 hover:bg-black/10 ${
        liked ? 'text-danger' : 'text-neutral-500 hover:text-danger'
      } ${className}`}
    >
      <Heart className={`size-[18px] ${liked ? 'fill-current' : ''}`} />
    </button>
  );
}
