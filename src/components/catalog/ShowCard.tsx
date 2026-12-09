import React from 'react';
import { Bookmark } from 'lucide-react';
import { useWatchlist } from '../../context/WatchlistContext';
import type { Show } from '../../types/show';
import { PosterImage } from '../common/PosterImage';

interface ShowCardProps {
  show: Show;
  onSelect: (show: Show) => void;
}

export const ShowCard: React.FC<ShowCardProps> = ({ show, onSelect }) => {
  const { isSaved, toggle } = useWatchlist();
  const saved = isSaved(show.show_id);

  return (
    <article className="group relative flex flex-col overflow-hidden border border-white/15 bg-[#0A0A0A] transition-all duration-200 hover:-translate-y-1 hover:border-[#DF2531] hover:shadow-crimson">
      <button
        type="button"
        onClick={() => onSelect(show)}
        className="flex flex-1 flex-col text-left focus:outline-none"
      >
        <div className="relative w-full overflow-hidden bg-black">
          <PosterImage
            posterPath={show.poster_path}
            title={show.title}
            showId={show.show_id}
            showIdNum={show.show_id_num}
            type={show.type}
            releaseYear={show.release_year}
            size="w342"
            retinaSize="w500"
          />

          {/* Top badges */}
          <span className="absolute left-2 top-2 bg-black/85 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
            {show.type}
          </span>
          <span className="absolute right-2 top-2 bg-[#DF2531] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
            {show.rating}
          </span>

          {/* Subtle synopsis peek on hover */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/85 to-transparent p-3 pt-10 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <p className="line-clamp-3 text-[11px] leading-snug text-white/90">
              {show.description}
            </p>
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between p-3">
          <div>
            <h3 className="line-clamp-1 text-sm font-bold text-white transition-colors group-hover:text-[#DF2531]">
              {show.title}
            </h3>
            <p className="mt-1 text-[11px] font-semibold text-white/60 tabular-nums">
              {show.release_year} • {show.duration}
            </p>
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
            <span className="truncate text-[10px] font-bold uppercase tracking-wider text-white/50">
              {show.genres[0] ?? 'Catalog'}
            </span>
            <span className="shrink-0 font-mono text-[10px] text-[#DF2531]/85">
              {show.show_id.toUpperCase()}
            </span>
          </div>
        </div>
      </button>

      {/* Watchlist quick button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggle(show.show_id);
        }}
        aria-label={saved ? `Remove ${show.title} from watchlist` : `Add ${show.title} to watchlist`}
        className={`absolute right-2 bottom-[92px] z-10 flex h-8 w-8 items-center justify-center rounded-full border transition-all ${
          saved
            ? 'border-[#DF2531] bg-[#DF2531] text-white opacity-100'
            : 'border-white/30 bg-black/80 text-white opacity-0 group-hover:opacity-100 hover:border-[#DF2531] hover:bg-[#DF2531]'
        }`}
      >
        <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} />
      </button>
    </article>
  );
};
