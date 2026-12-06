import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgePercent, Cpu, Heart, MessageSquareText, Search, Sparkles, Store } from 'lucide-react';
import Logo from '../assets/LogoMark.svg';
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard';
import { getCategories, getProducts } from '../lib/api';
import { categoryMeta } from '../lib/categories';
import { formatPrice } from '../lib/format';
import { shortName } from '../lib/assistantText';

// Demo questions for the hero; `query` fetches real catalog items to show as the "answer".
const PROMPTS = [
  { text: 'Прозрачный чехол для iPhone 15 Pro Max', query: { search: 'iPhone 15 Pro Max' } },
  { text: 'Смарт-часы до 20 000 ₸', query: { search: 'часы', max_price: 20000 } },
  { text: 'Именная кружка в подарок коллеге', query: { search: 'кружка' } },
];

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Types out the prompts one after another. */
function useTypewriter(lines, { speed = 35, pause = 2600 } = {}) {
  const [state, setState] = useState({ line: 0, chars: reducedMotion() ? lines[0].length : 0 });

  useEffect(() => {
    const text = lines[state.line];
    const done = state.chars >= text.length;
    const timer = setTimeout(
      () => {
        if (!done) setState((s) => ({ ...s, chars: s.chars + 1 }));
        else {
          const next = (state.line + 1) % lines.length;
          setState({ line: next, chars: reducedMotion() ? lines[next].length : 0 });
        }
      },
      done ? pause : speed,
    );
    return () => clearTimeout(timer);
  }, [state, lines, speed, pause]);

  const text = lines[state.line];
  return { line: state.line, text: text.slice(0, state.chars), done: state.chars >= text.length };
}

const PROMPT_TEXTS = PROMPTS.map((p) => p.text);

function ChatPreview() {
  const { line, text, done } = useTypewriter(PROMPT_TEXTS);
  const [answers, setAnswers] = useState([]);

  useEffect(() => {
    Promise.all(
      PROMPTS.map((p) => getProducts({ ...p.query, page_size: 2 }).then((d) => d.results).catch(() => [])),
    ).then(setAnswers);
  }, []);

  const shown = answers[line] ?? [];

  return (
    <div className="relative">
      <div className="glow pointer-events-none absolute -inset-6 rounded-[2.5rem] bg-gradient-to-br from-brand/30 via-transparent to-accent/20 blur-2xl" />
      <div className="relative rounded-[2rem] border border-line bg-surface/80 p-5 shadow-2xl shadow-black/20 backdrop-blur-xl sm:p-6">
        <div className="mb-5 flex items-center gap-2.5 border-b border-line pb-4">
          <img src={Logo} alt="" className="size-7" />
          <div className="text-sm">
            <p className="font-semibold leading-tight">AI-ассистент</p>
            <p className="flex items-center gap-1 text-xs text-accent">
              <span className="size-1.5 rounded-full bg-accent" /> онлайн
            </p>
          </div>
        </div>

        <div className="space-y-4" aria-hidden="true">
          <div className="flex justify-end">
            <p className="min-h-10 max-w-[85%] rounded-3xl rounded-br-lg bg-brand px-4 py-2.5 text-sm text-white">
              {text}
              {!done && <span className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-blink bg-white" />}
            </p>
          </div>

          <div className={`space-y-2.5 transition-opacity duration-500 ${done ? 'opacity-100' : 'opacity-0'}`}>
            <p className="text-sm text-muted">Вот что нашлось в каталоге:</p>
            {shown.map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2 p-2.5">
                <img src={p.image_url} alt="" className="size-12 shrink-0 rounded-xl bg-white object-contain p-1" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{shortName(p.name, 6)}</p>
                  <p className="text-xs text-muted">{p.marketplaces?.[0]?.name}</p>
                </div>
                <p className="shrink-0 text-sm font-semibold">{formatPrice(p.min_price)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Hero({ total }) {
  return (
    <section className="relative overflow-hidden">
      <div className="glow pointer-events-none absolute -top-48 left-1/2 h-[560px] w-[1000px] -translate-x-1/2 rounded-full bg-brand/20 blur-[120px]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)]"
        style={{ backgroundImage: 'radial-gradient(var(--color-line) 1px, transparent 1px)', backgroundSize: '24px 24px' }}
      />

      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 pb-16 pt-12 sm:px-6 md:pt-20 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand-soft px-3 py-1 text-xs font-medium text-brand">
            <Cpu className="size-3.5" /> Локальная AI-модель + поиск по каталогу
          </span>
          <h1 className="mt-6 font-display text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl xl:text-[3.5rem]">
            Найдите нужный товар <span className="text-gradient">по лучшей цене</span>
          </h1>
          <p className="mt-5 max-w-xl text-base text-muted sm:text-lg">
            Опишите, что ищете, своими словами — AI-ассистент найдёт подходящие товары среди{' '}
            {total ? <span className="font-semibold text-fg">{total.toLocaleString('ru-RU')}</span> : 'тысяч'} позиций каталога
            и подскажет, что выбрать.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/assistant"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white shadow-lg shadow-brand/30 transition hover:-translate-y-0.5 hover:bg-brand-hover"
            >
              <Sparkles className="size-4" /> Спросить ассистента
            </Link>
            <Link
              to="/catalog"
              className="inline-flex h-12 items-center gap-2 rounded-full border border-line bg-surface px-6 text-sm font-semibold transition hover:bg-surface-2"
            >
              Открыть каталог <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap gap-2">
            {PROMPT_TEXTS.map((prompt) => (
              <Link
                key={prompt}
                to={`/assistant?q=${encodeURIComponent(prompt)}`}
                className="rounded-full border border-line px-3.5 py-1.5 text-xs text-muted transition hover:border-brand/50 hover:text-fg"
              >
                {prompt}
              </Link>
            ))}
          </div>
        </div>

        <ChatPreview />
      </div>
    </section>
  );
}

const FEATURES = [
  { icon: Cpu, title: 'Работает локально', text: 'Модель запускается на вашем компьютере — запросы не уходят в облако.' },
  { icon: Store, title: 'Цены магазинов', text: 'Предложения маркетплейсов в одном месте, лучшая цена — сверху.' },
  { icon: Heart, title: 'Без регистрации', text: 'Избранное и история чата сохраняются прямо в браузере.' },
];

function Section({ title, subtitle, link, children }) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
          {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
        </div>
        {link && (
          <Link to={link.to} className="flex shrink-0 items-center gap-1 text-sm font-medium text-brand hover:text-brand-hover">
            {link.label} <ArrowRight className="size-4" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function CategoryTile({ category }) {
  const { label, icon: Icon } = categoryMeta(category.name);
  return (
    <Link
      to={`/catalog?sub_category=${category.id}`}
      className="group relative flex min-h-56 flex-col justify-between overflow-hidden rounded-3xl border border-line bg-surface p-6 transition hover:border-brand/50"
    >
      <div className="flex items-start justify-between">
        <div>
          <span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand transition group-hover:bg-brand group-hover:text-white">
            <Icon className="size-5" />
          </span>
          <h3 className="mt-4 font-display text-lg font-semibold">{label}</h3>
          <p className="text-sm text-muted">{category.product_count.toLocaleString('ru-RU')} товаров</p>
        </div>
        <ArrowRight className="size-5 text-subtle transition group-hover:translate-x-1 group-hover:text-brand" />
      </div>
      <div className="mt-6 flex gap-2">
        {(category.preview || []).map((p) => (
          <div key={p.id} className="aspect-square flex-1 overflow-hidden rounded-2xl bg-white ring-1 ring-line">
            <img src={p.image_url} alt="" className="size-full object-contain p-2 transition duration-300 group-hover:scale-105" />
          </div>
        ))}
      </div>
    </Link>
  );
}

const STEPS = [
  { icon: MessageSquareText, title: 'Опишите запрос', text: 'Бюджет, назначение, любимый бренд — пишите как другу.' },
  { icon: Search, title: 'AI найдёт товары', text: 'Поиск по смыслу находит подходящее, даже если слова не совпадают.' },
  { icon: BadgePercent, title: 'Сравните и купите', text: 'Смотрите предложения магазинов и переходите к лучшему.' },
];

export default function Home() {
  const [popular, setPopular] = useState(null);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    getProducts({ page_size: 8, ordering: '-popularity' })
      .then((data) => {
        setPopular(data.results);
        setTotal(data.count);
      })
      .catch(() => setPopular([]));

    getCategories()
      .then((cats) =>
        Promise.all(
          cats.map((cat) =>
            getProducts({ sub_category: cat.id, page_size: 3 })
              .then((data) => ({ ...cat, preview: data.results }))
              .catch(() => cat),
          ),
        ),
      )
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  return (
    <>
      <Hero total={total} />

      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <ul className="grid gap-px overflow-hidden rounded-3xl border border-line bg-line md:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4 bg-surface p-5">
              <Icon className="mt-0.5 size-5 shrink-0 text-brand" />
              <div>
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {categories.length > 0 && (
        <Section title="Категории" link={{ to: '/catalog', label: 'Весь каталог' }}>
          <div className={`grid gap-4 ${categories.length > 2 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'}`}>
            {categories.map((cat) => <CategoryTile key={cat.id} category={cat} />)}
          </div>
        </Section>
      )}

      <Section title="Популярное" subtitle="Товары, которые чаще всего смотрят" link={{ to: '/catalog', label: 'Смотреть все' }}>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {popular === null
            ? Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)
            : popular.map((p) => <ProductCard key={p.id} product={p} eager />)}
        </div>
      </Section>

      <Section title="Как это работает">
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="relative rounded-3xl border border-line bg-surface p-6">
              <span className="absolute right-6 top-5 font-display text-5xl font-semibold text-surface-3">{i + 1}</span>
              <span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-5 font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ol>
        <div className="relative mt-10 overflow-hidden rounded-3xl border border-brand/30 p-8 md:p-12">
          <div className="absolute inset-0 bg-gradient-to-br from-brand/25 via-surface to-accent/15" />
          <div className="relative flex flex-col items-center justify-between gap-6 text-center md:flex-row md:text-left">
            <div>
              <h3 className="font-display text-xl font-semibold sm:text-2xl">Не знаете, что выбрать?</h3>
              <p className="mt-2 text-sm text-muted">Опишите задачу — ассистент подберёт варианты под ваш бюджет.</p>
            </div>
            <Link
              to="/assistant"
              className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white shadow-lg shadow-brand/30 transition hover:-translate-y-0.5 hover:bg-brand-hover"
            >
              <Sparkles className="size-4" /> Начать диалог
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
