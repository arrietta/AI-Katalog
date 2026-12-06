import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, PackageSearch, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard';
import EmptyState from '../components/EmptyState';
import { getCategories, getProducts } from '../lib/api';
import { categoryMeta } from '../lib/categories';
import { pluralize } from '../lib/format';
import { useDebounce } from '../hooks/useDebounce';

const PAGE_SIZE = 24;
const FILTER_KEYS = ['search', 'sub_category', 'ordering', 'min_price', 'max_price'];

const SORT_OPTIONS = [
  { value: '', label: 'По популярности' },
  { value: 'min_price', label: 'Сначала дешевле' },
  { value: '-min_price', label: 'Сначала дороже' },
  { value: 'name', label: 'По названию' },
];

function PriceFilter({ params, setParam }) {
  const [min, setMin] = useState(params.get('min_price') || '');
  const [max, setMax] = useState(params.get('max_price') || '');
  const dMin = useDebounce(min, 500);
  const dMax = useDebounce(max, 500);

  useEffect(() => setParam('min_price', dMin), [dMin]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setParam('max_price', dMax), [dMax]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset local inputs when filters are cleared from outside.
  const urlMin = params.get('min_price') || '';
  const urlMax = params.get('max_price') || '';
  useEffect(() => { if (!urlMin) setMin(''); }, [urlMin]);
  useEffect(() => { if (!urlMax) setMax(''); }, [urlMax]);

  const inputClass =
    'h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm placeholder:text-subtle focus:border-brand focus:outline-none';

  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold">Цена, ₸</h3>
      <div className="flex items-center gap-2">
        <input type="number" min="0" inputMode="numeric" placeholder="от" value={min} onChange={(e) => setMin(e.target.value)} className={inputClass} aria-label="Минимальная цена" />
        <span className="text-subtle">—</span>
        <input type="number" min="0" inputMode="numeric" placeholder="до" value={max} onChange={(e) => setMax(e.target.value)} className={inputClass} aria-label="Максимальная цена" />
      </div>
    </div>
  );
}

function Filters({ categories, params, setParam, onReset, hasFilters }) {
  const active = params.get('sub_category') || '';
  return (
    <div className="space-y-7">
      <div>
        <h3 className="mb-3 text-sm font-semibold">Категория</h3>
        <ul className="space-y-1">
          {[{ id: '', name: '', product_count: null }, ...categories].map((cat) => {
            const isActive = String(cat.id) === active;
            return (
              <li key={cat.id || 'all'}>
                <button
                  onClick={() => setParam('sub_category', cat.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                    isActive ? 'bg-brand-soft font-medium text-brand' : 'text-muted hover:bg-surface-2 hover:text-fg'
                  }`}
                >
                  <span>{cat.id ? categoryMeta(cat.name).label : 'Все товары'}</span>
                  {cat.product_count !== null && <span className="text-xs text-subtle">{cat.product_count}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <PriceFilter params={params} setParam={setParam} />
      {hasFilters && (
        <button onClick={onReset} className="flex items-center gap-2 text-sm font-medium text-muted hover:text-fg">
          <RotateCcw className="size-4" /> Сбросить фильтры
        </button>
      )}
    </div>
  );
}

export default function Catalog() {
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [count, setCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState('loading'); // loading | more | ready | error
  const [filtersOpen, setFiltersOpen] = useState(false);

  const filterKey = FILTER_KEYS.map((k) => params.get(k) || '').join('|');
  const hasFilters = FILTER_KEYS.some((k) => k !== 'ordering' && params.get(k));
  const search = params.get('search');

  // Page number is tied to the filter set it was loaded for, so changing filters starts from page 1.
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;

  useEffect(() => {
    getCategories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const query = { page, page_size: PAGE_SIZE };
    FILTER_KEYS.forEach((k) => params.get(k) && (query[k] = params.get(k)));

    setStatus(page === 1 ? 'loading' : 'more');
    getProducts(query, { signal: controller.signal })
      .then((data) => {
        setProducts((prev) => (page === 1 ? data.results : [...prev, ...data.results]));
        setCount(data.count);
        setHasMore(Boolean(data.next));
        setStatus('ready');
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          console.error(err);
          setStatus('error');
        }
      });
    return () => controller.abort();
  }, [filterKey, page]); // eslint-disable-line react-hooks/exhaustive-deps

  const setParam = (key, value) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === '' || value === null || value === undefined) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );
  };

  const resetFilters = () => setParams({}, { replace: true });

  const activeCategory = categories.find((c) => String(c.id) === params.get('sub_category'));
  const title = activeCategory ? categoryMeta(activeCategory.name).label : 'Каталог';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-muted">
            {status === 'loading'
              ? 'Загрузка…'
              : `${count.toLocaleString('ru-RU')} ${pluralize(count, ['товар', 'товара', 'товаров'])}`}
            {search && <> по запросу «{search}»</>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFiltersOpen(true)}
            className="flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium lg:hidden"
          >
            <SlidersHorizontal className="size-4" /> Фильтры
            {hasFilters && <span className="size-2 rounded-full bg-brand" />}
          </button>
          <select
            value={params.get('ordering') || ''}
            onChange={(e) => setParam('ordering', e.target.value)}
            aria-label="Сортировка"
            className="h-10 cursor-pointer rounded-full border border-line bg-surface px-4 text-sm font-medium focus:border-brand focus:outline-none"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      {search && (
        <div className="mb-6 flex flex-wrap gap-2">
          <button
            onClick={() => setParam('search', '')}
            className="flex items-center gap-1.5 rounded-full bg-surface-2 py-1.5 pl-3.5 pr-2.5 text-sm hover:bg-surface-3"
          >
            «{search}» <X className="size-3.5 text-muted" />
          </button>
        </div>
      )}

      {categories.length > 0 && (
        <div className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 scrollbar-none lg:hidden">
          {[{ id: '', name: '' }, ...categories].map((cat) => {
            const isActive = String(cat.id) === (params.get('sub_category') || '');
            return (
              <button
                key={cat.id || 'all'}
                onClick={() => setParam('sub_category', cat.id)}
                className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition ${
                  isActive ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-muted hover:text-fg'
                }`}
              >
                {cat.id ? categoryMeta(cat.name).label : 'Все'}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex gap-8">
        <aside className="sticky top-[calc(var(--header-h)+2rem)] hidden h-fit w-60 shrink-0 lg:block">
          <Filters categories={categories} params={params} setParam={setParam} onReset={resetFilters} hasFilters={hasFilters} />
        </aside>

        <main className="min-w-0 flex-1">
          {status === 'error' ? (
            <EmptyState
              icon={PackageSearch}
              title="Не удалось загрузить товары"
              text="Проверьте, что сервер запущен, и попробуйте снова."
              action={
                <button onClick={() => window.location.reload()} className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white">
                  Обновить
                </button>
              }
            />
          ) : status === 'loading' ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 12 }, (_, i) => <ProductCardSkeleton key={i} />)}
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title="Ничего не найдено"
              text="Попробуйте изменить запрос или сбросить фильтры. А ещё можно спросить AI-ассистента."
              action={
                <button onClick={resetFilters} className="rounded-full bg-surface-2 px-5 py-2.5 text-sm font-semibold hover:bg-surface-3">
                  Сбросить фильтры
                </button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
                {products.map((p, i) => <ProductCard key={p.id} product={p} eager={i < 8} />)}
              </div>
              {hasMore && (
                <div className="mt-10 flex justify-center">
                  <button
                    onClick={() => setPageState({ key: filterKey, page: page + 1 })}
                    disabled={status === 'more'}
                    className="flex h-12 items-center gap-2 rounded-full border border-line bg-surface px-8 text-sm font-semibold transition hover:bg-surface-2 disabled:opacity-60"
                  >
                    {status === 'more' && <Loader2 className="size-4 animate-spin" />}
                    Показать ещё
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {filtersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Фильтры">
          <div className="absolute inset-0 bg-black/60 animate-fade-in" onClick={() => setFiltersOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl border-t border-line bg-surface p-6 animate-fade-in">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Фильтры</h2>
              <button onClick={() => setFiltersOpen(false)} className="grid size-9 place-items-center rounded-full bg-surface-2" aria-label="Закрыть">
                <X className="size-4" />
              </button>
            </div>
            <Filters categories={categories} params={params} setParam={setParam} onReset={resetFilters} hasFilters={hasFilters} />
            <button onClick={() => setFiltersOpen(false)} className="mt-8 h-12 w-full rounded-full bg-brand text-sm font-semibold text-white">
              Показать {count.toLocaleString('ru-RU')} {pluralize(count, ['товар', 'товара', 'товаров'])}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
