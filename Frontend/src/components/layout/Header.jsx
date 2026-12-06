import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Heart, LayoutGrid, Moon, Search, Sparkles, Sun, X } from 'lucide-react';
import Logo from '../../assets/LogoMark.svg';
import { useFavorites } from '../../context/FavoritesContext';
import { useTheme } from '../../hooks/useTheme';

const navLinkClass = ({ isActive }) =>
  `flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-surface-3 text-fg' : 'text-muted hover:text-fg hover:bg-surface-2'
  }`;

function SearchForm({ autoFocus, onDone }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [query, setQuery] = useState('');

  // Mirror the catalog's search param so the header shows what's being searched.
  useEffect(() => {
    setQuery(location.pathname === '/catalog' ? params.get('search') || '' : '');
  }, [location.pathname, params]);

  const submit = (e) => {
    e.preventDefault();
    const next = new URLSearchParams(location.pathname === '/catalog' ? params : undefined);
    if (query.trim()) next.set('search', query.trim());
    else next.delete('search');
    navigate(`/catalog?${next}`);
    onDone?.();
  };

  return (
    <form onSubmit={submit} role="search" className="relative w-full">
      <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-subtle" />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoFocus={autoFocus}
        placeholder="Поиск товаров, брендов…"
        aria-label="Поиск товаров"
        className="h-11 w-full rounded-full border border-line bg-surface pl-11 pr-4 text-sm text-fg placeholder:text-subtle transition focus:border-brand focus:outline-none"
      />
    </form>
  );
}

export default function Header() {
  const { count } = useFavorites();
  const [mobileSearch, setMobileSearch] = useState(false);
  const { theme, toggle: toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-40 h-(--header-h) border-b border-line/70 bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-7xl items-center gap-4 px-4 sm:px-6">
        {mobileSearch ? (
          <>
            <SearchForm autoFocus onDone={() => setMobileSearch(false)} />
            <button
              onClick={() => setMobileSearch(false)}
              className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"
              aria-label="Закрыть поиск"
            >
              <X className="size-5" />
            </button>
          </>
        ) : (
          <>
            <Link to="/" className="flex shrink-0 items-center gap-2.5">
              <img src={Logo} alt="" className="size-8" />
              <span className="font-display text-base font-semibold tracking-tight md:max-lg:hidden">AI Catalog</span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex lg:ml-4">
              <NavLink to="/catalog" className={navLinkClass}>
                <LayoutGrid className="size-4" /> Каталог
              </NavLink>
              <NavLink to="/assistant" className={navLinkClass}>
                <Sparkles className="size-4" /> AI-ассистент
              </NavLink>
            </nav>

            <div className="mx-auto hidden w-full min-w-0 max-w-md md:block">
              <SearchForm />
            </div>

            <div className="ml-auto flex items-center gap-1 md:ml-0">
              <button
                onClick={toggleTheme}
                className="grid size-10 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-fg"
                aria-label={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
                title={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
              >
                {theme === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
              </button>
              <button
                onClick={() => setMobileSearch(true)}
                className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg md:hidden"
                aria-label="Поиск"
              >
                <Search className="size-5" />
              </button>
              <NavLink
                to="/favorites"
                className={({ isActive }) =>
                  `relative hidden items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition-colors md:flex ${
                    isActive ? 'bg-surface-3 text-fg' : 'text-muted hover:bg-surface-2 hover:text-fg'
                  }`
                }
              >
                <Heart className="size-4" /> Избранное
                {count > 0 && (
                  <span className="grid min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-semibold leading-5 text-white">
                    {count}
                  </span>
                )}
              </NavLink>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
