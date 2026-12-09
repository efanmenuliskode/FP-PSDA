import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Bookmark, Menu, X } from 'lucide-react';
import { useWatchlist } from '../../context/WatchlistContext';

const NAV_ITEMS = [
  { to: '/', label: 'HOME', end: true },
  { to: '/catalog', label: 'CATALOG', end: false },
  { to: '/insights', label: 'INSIGHTS', end: false },
  { to: '/watchlist', label: 'WATCHLIST', end: false },
];

export const Navbar: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { count } = useWatchlist();
  const location = useLocation();
  const isHome = location.pathname === '/';

  return (
    <header
      className={`sticky top-0 z-40 transition-colors ${
        isHome
          ? 'bg-[#DF2531] text-black border-b border-black/15'
          : 'bg-black/95 text-white backdrop-blur-md border-b border-white/15'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand mark (Mokoto / Orbitron inspired by referen1.jpg) */}
        <Link
          to="/"
          className="group flex items-center gap-2.5 focus:outline-none"
          onClick={() => setMobileOpen(false)}
        >
          <span
            className={`inline-flex h-7 w-7 items-center justify-center font-brand text-xs font-black tracking-tighter ${
              isHome ? 'bg-black text-[#DF2531]' : 'bg-[#DF2531] text-white'
            }`}
          >
            CI
          </span>
          <span className="font-brand text-base sm:text-lg font-extrabold tracking-[0.14em] uppercase">
            CINEINDEX
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => {
                const base =
                  'relative inline-flex items-center gap-1.5 py-1 text-xs font-bold tracking-[0.14em] uppercase transition-opacity';
                if (isHome) {
                  return `${base} ${
                    isActive
                      ? 'text-black after:absolute after:bottom-0 after:left-0 after:h-[2px] after:w-full after:bg-black'
                      : 'text-black/75 hover:text-black'
                  }`;
                }
                return `${base} ${
                  isActive
                    ? 'text-[#DF2531] after:absolute after:bottom-0 after:left-0 after:h-[2px] after:w-full after:bg-[#DF2531]'
                    : 'text-white/75 hover:text-white'
                }`;
              }}
            >
              {item.label === 'WATCHLIST' && <Bookmark className="h-3.5 w-3.5" />}
              <span>{item.label}</span>
              {item.label === 'WATCHLIST' && count > 0 && (
                <span
                  className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-extrabold tabular-nums ${
                    isHome ? 'bg-black text-[#DF2531]' : 'bg-[#DF2531] text-white'
                  }`}
                >
                  {count}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className={`inline-flex items-center justify-center rounded-md p-2 md:hidden ${
            isHome ? 'text-black hover:bg-black/10' : 'text-white hover:bg-white/10'
          }`}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className={`border-t md:hidden ${
            isHome ? 'border-black/15 bg-[#DF2531] text-black' : 'border-white/10 bg-black text-white'
          }`}
        >
          <div className="flex flex-col space-y-1 px-4 py-4">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded px-3 py-2.5 text-xs font-bold tracking-[0.14em] uppercase ${
                    isHome
                      ? isActive
                        ? 'bg-black text-white'
                        : 'text-black hover:bg-black/10'
                      : isActive
                        ? 'bg-[#DF2531] text-white'
                        : 'text-white/80 hover:bg-white/10'
                  }`
                }
              >
                <span>{item.label}</span>
                {item.label === 'WATCHLIST' && count > 0 && (
                  <span className="tabular-nums text-[11px] font-extrabold">{count}</span>
                )}
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};
