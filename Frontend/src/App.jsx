import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import TabBar from './components/layout/TabBar';
import ScrollToTop from './components/ScrollToTop';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import ProductPage from './pages/ProductPage';
import Favorites from './pages/Favorites';
import Chat from './pages/Chat';
import NotFound from './pages/NotFound';

export default function App() {
  const { pathname } = useLocation();
  const isChat = pathname === '/assistant';

  return (
    <div className="flex min-h-dvh flex-col pb-(--tabbar-h)">
      <ScrollToTop />
      <Header />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/product/:id" element={<ProductPage />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/assistant" element={<Chat />} />
          <Route path="/assistent" element={<Navigate to="/assistant" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!isChat && <Footer />}
      <TabBar />
    </div>
  );
}
