import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getFavoriteIds, toggleFavorite } from '../lib/api';
import { getUserId } from '../lib/userId';

const FavoritesContext = createContext(null);

export function FavoritesProvider({ children }) {
  const userId = useMemo(() => getUserId(), []);
  const [ids, setIds] = useState(() => new Set());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    getFavoriteIds(userId)
      .then((list) => setIds(new Set(list)))
      .catch((err) => console.error('Не удалось загрузить избранное', err))
      .finally(() => setReady(true));
  }, [userId]);

  const setLiked = (id, liked) =>
    setIds((prev) => {
      const next = new Set(prev);
      if (liked) next.add(id);
      else next.delete(id);
      return next;
    });

  const toggle = useCallback(
    async (productId) => {
      const wasLiked = ids.has(productId);
      setLiked(productId, !wasLiked);
      try {
        const liked = await toggleFavorite(userId, productId);
        setLiked(productId, liked);
      } catch (err) {
        console.error('Не удалось обновить избранное', err);
        setLiked(productId, wasLiked);
      }
    },
    [ids, userId],
  );

  const value = useMemo(
    () => ({ userId, ids, ready, count: ids.size, isFavorite: (id) => ids.has(id), toggle }),
    [userId, ids, ready, toggle],
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites must be used inside FavoritesProvider');
  return ctx;
}
