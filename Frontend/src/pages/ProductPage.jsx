import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight, ExternalLink, PackageX, Sparkles, Star, Store } from 'lucide-react';
import FavoriteButton from '../components/FavoriteButton';
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard';
import EmptyState from '../components/EmptyState';
import { getProduct, getProducts } from '../lib/api';
import { averageRating, formatPrice, pluralize } from '../lib/format';
import { categoryMeta } from '../lib/categories';

function Offers({ marketplaces }) {
  if (!marketplaces.length) {
    return <p className="rounded-2xl bg-surface-2 p-4 text-sm text-muted">Сейчас нет предложений от магазинов.</p>;
  }
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
      {marketplaces.map((mp, i) => (
        <li key={mp.id} className="flex items-center justify-between gap-4 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-3 text-muted">
              <Store className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-medium">{mp.name}</p>
              {i === 0 && marketplaces.length > 1 && <p className="text-xs font-medium text-accent">Лучшая цена</p>}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="font-semibold">{formatPrice(mp.price)}</span>
            {mp.link && (
              <a
                href={mp.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-hover"
              >
                В магазин <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Description({ text }) {
  const [expanded, setExpanded] = useState(false);
  if (!text?.trim()) return <p className="text-sm text-muted">Описание отсутствует.</p>;
  const long = text.length > 600;
  return (
    <div>
      <p className={`whitespace-pre-line text-sm leading-relaxed text-muted ${!expanded && long ? 'line-clamp-6' : ''}`}>{text}</p>
      {long && (
        <button onClick={() => setExpanded((v) => !v)} className="mt-3 text-sm font-medium text-brand hover:text-brand-hover">
          {expanded ? 'Свернуть' : 'Читать полностью'}
        </button>
      )}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="mx-auto grid max-w-7xl gap-10 px-4 py-8 sm:px-6 lg:grid-cols-2">
      <div className="skeleton aspect-square rounded-3xl" />
      <div className="space-y-4">
        <div className="skeleton h-4 w-1/4 rounded" />
        <div className="skeleton h-9 w-full rounded" />
        <div className="skeleton h-9 w-2/3 rounded" />
        <div className="skeleton mt-8 h-12 w-1/3 rounded" />
        <div className="skeleton h-40 w-full rounded-2xl" />
      </div>
    </div>
  );
}

export default function ProductPage() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [error, setError] = useState(false);
  const [similar, setSimilar] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setProduct(null);
    setError(false);
    setSimilar(null);

    getProduct(id, { signal: controller.signal })
      .then((data) => {
        setProduct(data);
        if (data.sub_category?.id) {
          getProducts({ sub_category: data.sub_category.id, page_size: 5 }, { signal: controller.signal })
            .then((res) => setSimilar(res.results.filter((p) => p.id !== data.id).slice(0, 4)))
            .catch(() => {});
        }
      })
      .catch(() => !controller.signal.aborted && setError(true));
    return () => controller.abort();
  }, [id]);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={PackageX}
          title="Товар не найден"
          text="Возможно, он был удалён или ссылка устарела."
          action={<Link to="/catalog" className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white">В каталог</Link>}
        />
      </div>
    );
  }
  if (!product) return <Skeleton />;

  const marketplaces = product.marketplaces || [];
  const specs = product.specifications || [];
  const rating = averageRating(product.reviews);
  const category = product.sub_category;
  const askAssistant = `/assistant?q=${encodeURIComponent(`Расскажи подробнее про «${product.name}». Есть ли похожие альтернативы?`)}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <nav aria-label="Навигация" className="mb-6 flex items-center gap-1.5 text-sm text-subtle">
        <Link to="/catalog" className="hover:text-fg">Каталог</Link>
        {category && (
          <>
            <ChevronRight className="size-3.5" />
            <Link to={`/catalog?sub_category=${category.id}`} className="hover:text-fg">{categoryMeta(category.name).label}</Link>
          </>
        )}
      </nav>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:h-fit">
          <div className="aspect-square overflow-hidden rounded-3xl bg-white">
            <img src={product.image_url} alt={product.name} className="size-full object-contain p-8 sm:p-12" />
          </div>
        </div>

        <div>
          {product.brand_name?.name && (
            <p className="mb-2 text-sm font-medium text-brand">{product.brand_name.name}</p>
          )}
          <h1 className="text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{product.name}</h1>
          {rating !== null && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-muted">
              <Star className="size-4 fill-amber-400 text-amber-400" />
              <span className="font-medium text-fg">{rating.toFixed(1)}</span>·
              {product.reviews.length} {pluralize(product.reviews.length, ['отзыв', 'отзыва', 'отзывов'])}
            </p>
          )}

          <div className="mt-8 rounded-3xl border border-line bg-surface p-6">
            <p className="text-sm text-muted">{marketplaces.length > 1 ? 'Лучшая цена' : 'Цена'}</p>
            <p className="mt-1 font-display text-3xl font-semibold tracking-tight sm:text-4xl">{formatPrice(product.min_price)}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {marketplaces[0]?.link && (
                <a
                  href={marketplaces[0].link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-hover sm:flex-none"
                >
                  Купить в {marketplaces[0].name} <ExternalLink className="size-4" />
                </a>
              )}
              <FavoriteButton productId={product.id} withLabel />
            </div>
          </div>

          <Link
            to={askAssistant}
            className="mt-4 flex items-center gap-3 rounded-2xl border border-brand/30 bg-brand-soft p-4 text-sm transition hover:border-brand/60"
          >
            <Sparkles className="size-5 shrink-0 text-brand" />
            <span>
              <span className="font-semibold">Сомневаетесь?</span>{' '}
              <span className="text-muted">Спросите AI-ассистента об этом товаре и альтернативах</span>
            </span>
            <ChevronRight className="ml-auto size-4 shrink-0 text-brand" />
          </Link>

          <section className="mt-10">
            <h2 className="mb-4 text-lg font-semibold">
              Предложения магазинов <span className="text-subtle">{marketplaces.length}</span>
            </h2>
            <Offers marketplaces={marketplaces} />
          </section>

          {specs.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-4 text-lg font-semibold">Характеристики</h2>
              <dl className="divide-y divide-line rounded-2xl border border-line bg-surface">
                {specs.map((spec, i) => (
                  <div key={i} className="grid grid-cols-2 gap-4 px-4 py-3 text-sm">
                    <dt className="text-muted">{spec.key}</dt>
                    <dd>{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <section className="mt-10">
            <h2 className="mb-4 text-lg font-semibold">Описание</h2>
            <Description text={product.description} />
          </section>
        </div>
      </div>

      {(similar === null || similar.length > 0) && (
        <section className="mt-20">
          <h2 className="mb-6 font-display text-2xl font-semibold tracking-tight">Похожие товары</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            {similar === null
              ? Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)
              : similar.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
