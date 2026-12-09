import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#DF2531] text-black border-t border-black/15">
      {/* Bold editorial CTA strip inspired by referen2.jpg bottom */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <h2 className="font-display text-3xl sm:text-5xl uppercase leading-[0.95] tracking-tight">
            EXPLORE THE ENTIRE
            <br />
            NETFLIX ARCHIVE.
          </h2>

          <Link
            to="/catalog"
            aria-label="Explore full catalog"
            className="group inline-flex h-14 w-14 items-center justify-center rounded-full bg-black text-white transition-transform duration-200 hover:scale-105 hover:bg-neutral-900"
          >
            <ArrowRight className="h-6 w-6 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>

          <div className="text-left md:text-right">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em]">FP-PSDA PROJECT</p>
            <p className="mt-1 text-xs font-semibold text-black/80">
              8,793 Curated Movies &amp; TV Shows (1925–2021)
            </p>
          </div>
        </div>

        <hr className="my-8 border-black/25" />

        <div className="flex flex-col gap-4 text-xs font-semibold sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="font-brand text-sm font-extrabold tracking-[0.14em]">CINEINDEX</span>
            <span className="text-black/65">•</span>
            <span className="text-black/80">
              Poster artwork via TMDB. Uses the TMDB API but is not endorsed or certified by TMDB.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5 uppercase tracking-[0.14em] font-bold">
            <Link to="/" className="hover:underline">
              Home
            </Link>
            <Link to="/catalog" className="hover:underline">
              Catalog
            </Link>
            <Link to="/insights" className="hover:underline">
              Insights
            </Link>
            <Link to="/watchlist" className="hover:underline">
              Watchlist
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
