import { Link } from 'react-router-dom';
import Logo from '../../assets/LogoMark.svg';

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <img src={Logo} alt="" className="size-7" />
          <div>
            <p className="font-display text-sm font-semibold">AI Catalog</p>
            <p className="text-sm text-subtle">Сравнение цен и подбор товаров с помощью AI</p>
          </div>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
          <Link to="/catalog" className="hover:text-fg">Каталог</Link>
          <Link to="/assistant" className="hover:text-fg">AI-ассистент</Link>
          <Link to="/favorites" className="hover:text-fg">Избранное</Link>
        </nav>
      </div>
    </footer>
  );
}
