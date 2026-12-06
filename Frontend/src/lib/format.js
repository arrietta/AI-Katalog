const priceFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

export function formatPrice(value) {
  const number = Number(value);
  if (value === null || value === undefined || Number.isNaN(number)) return '—';
  return `${priceFormatter.format(number)} ₸`;
}

export function pluralize(count, [one, few, many]) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function averageRating(reviews = []) {
  if (!reviews.length) return null;
  return reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / reviews.length;
}
