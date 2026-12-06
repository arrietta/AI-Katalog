import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="font-display text-7xl font-semibold text-gradient">404</p>
      <h1 className="mt-6 font-display text-2xl font-semibold">Страница не найдена</h1>
      <p className="mt-2 text-muted">Похоже, такой страницы нет. Вернитесь на главную или загляните в каталог.</p>
      <div className="mt-8 flex gap-3">
        <Link to="/" className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover">
          На главную
        </Link>
        <Link to="/catalog" className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold hover:bg-surface-2">
          Каталог
        </Link>
      </div>
    </div>
  );
}
