import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
export const WS_URL = import.meta.env.VITE_WS_URL || `${API_URL.replace(/^http/, 'ws')}/ws/chat/`;

const api = axios.create({ baseURL: API_URL });

export async function getProducts(params = {}, { signal } = {}) {
  const { data } = await api.get('/catalog/products/', { params, signal });
  return data;
}

export async function getProduct(id, { signal } = {}) {
  const { data } = await api.get(`/catalog/products/${id}/`, { signal });
  return data;
}

export async function getProductsByIds(ids) {
  if (!ids.length) return [];
  const data = await getProducts({ id__in: ids.join(','), page_size: ids.length });
  // Preserve the order in which the assistant mentioned them.
  const byId = new Map(data.results.map((p) => [p.id, p]));
  return ids.map((id) => byId.get(id)).filter(Boolean);
}

export async function getCategories() {
  const { data } = await api.get('/catalog/categories/');
  return data;
}

export async function getFavoriteIds(user) {
  const { data } = await api.get('/catalog/favorites/ids/', { params: { user } });
  return data.ids;
}

export async function getFavoriteProducts(user) {
  const { data } = await api.get('/catalog/favorites/list/', { params: { user } });
  return data.products;
}

export async function toggleFavorite(user, product) {
  const { data } = await api.post('/catalog/favorites/toggle/', { user, product });
  return data.liked;
}
