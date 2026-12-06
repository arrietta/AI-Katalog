import { NavLink } from 'react-router-dom';
import { Heart, Home, LayoutGrid, Sparkles } from 'lucide-react';
import { useFavorites } from '../../context/FavoritesContext';

const tabs = [
  { to: '/', label: 'Главная', icon: Home, end: true },
  { to: '/catalog', label: 'Каталог', icon: LayoutGrid },
  { to: '/assistant', label: 'Ассистент', icon: Sparkles },
  { to: '/favorites', label: 'Избранное', icon: Heart },
];

/** Bottom navigation for phones. */
export default function TabBar() {
  const { count } = useFavorites();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 h-(--tabbar-h) border-t border-line bg-bg/90 backdrop-blur-xl md:hidden">
      <ul className="mx-auto grid h-full max-w-md grid-cols-4">
        {tabs.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                `relative flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-brand' : 'text-subtle'
                }`
              }
            >
              <Icon className="size-5" />
              {label}
              {to === '/favorites' && count > 0 && (
                <span className="absolute left-1/2 top-2 ml-2 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-semibold leading-4 text-white">
                  {count}
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
