import React, { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { DetailDrawer } from './components/catalog/DetailDrawer';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { CatalogProvider } from './context/CatalogContext';
import { WatchlistProvider } from './context/WatchlistContext';
import { CatalogPage } from './pages/CatalogPage';
import { HomePage } from './pages/HomePage';
import { InsightsPage } from './pages/InsightsPage';
import { WatchlistPage } from './pages/WatchlistPage';

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <WatchlistProvider>
        <CatalogProvider>
          <ScrollToTop />
          <div className="flex min-h-screen flex-col bg-black text-white">
            <Navbar />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/catalog" element={<CatalogPage />} />
                <Route path="/insights" element={<InsightsPage />} />
                <Route path="/watchlist" element={<WatchlistPage />} />
                <Route path="*" element={<HomePage />} />
              </Routes>
            </main>
            <Footer />
            <DetailDrawer />
          </div>
        </CatalogProvider>
      </WatchlistProvider>
    </BrowserRouter>
  );
};

export default App;
