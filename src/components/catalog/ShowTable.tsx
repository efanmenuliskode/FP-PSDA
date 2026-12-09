import React from 'react';
import { ArrowDown, ArrowUp, Bookmark } from 'lucide-react';
import { useWatchlist } from '../../context/WatchlistContext';
import type { Show, SortField, SortOrder } from '../../types/show';
import { PosterImage } from '../common/PosterImage';

interface ShowTableProps {
  shows: Show[];
  sortBy: SortField;
  sortOrder: SortOrder;
  onSortHeader: (field: SortField) => void;
  onSelect: (show: Show) => void;
}

export const ShowTable: React.FC<ShowTableProps> = ({
  shows,
  sortBy,
  sortOrder,
  onSortHeader,
  onSelect,
}) => {
  const { isSaved, toggle } = useWatchlist();

  const renderSortIcon = (field: SortField) => {
    if (sortBy !== field) return null;
    return sortOrder === 'asc' ? (
      <ArrowUp className="inline h-3.5 w-3.5 text-[#DF2531]" />
    ) : (
      <ArrowDown className="inline h-3.5 w-3.5 text-[#DF2531]" />
    );
  };

  return (
    <div className="overflow-x-auto border border-white/15 bg-[#080808]">
      <table className="w-full min-w-[680px] border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-white/15 bg-black text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/60">
            <th className="w-11 px-2.5 py-3">Poster</th>
            <th className="whitespace-nowrap px-2.5 py-3">
              <button
                type="button"
                onClick={() => onSortHeader('show_id_num')}
                className="inline-flex items-center gap-1 hover:text-white"
              >
                ID {renderSortIcon('show_id_num')}
              </button>
            </th>
            <th className="px-2.5 py-3">
              <button
                type="button"
                onClick={() => onSortHeader('title')}
                className="inline-flex items-center gap-1 hover:text-white"
              >
                Title {renderSortIcon('title')}
              </button>
            </th>
            <th className="whitespace-nowrap px-2.5 py-3">Type</th>
            <th className="whitespace-nowrap px-2.5 py-3">
              <button
                type="button"
                onClick={() => onSortHeader('release_year')}
                className="inline-flex items-center gap-1 hover:text-white"
              >
                Year {renderSortIcon('release_year')}
              </button>
            </th>
            <th className="whitespace-nowrap px-2.5 py-3">Rating</th>
            <th className="whitespace-nowrap px-2.5 py-3">
              <button
                type="button"
                onClick={() => onSortHeader('duration_value')}
                className="inline-flex items-center gap-1 hover:text-white"
              >
                Duration {renderSortIcon('duration_value')}
              </button>
            </th>
            <th className="px-2.5 py-3">Country</th>
            <th className="hidden whitespace-nowrap px-2.5 py-3 xl:table-cell">
              <button
                type="button"
                onClick={() => onSortHeader('date_added')}
                className="inline-flex items-center gap-1 hover:text-white"
              >
                Added {renderSortIcon('date_added')}
              </button>
            </th>
            <th className="w-10 px-2.5 py-3 text-right">Save</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {shows.map((show) => {
            const saved = isSaved(show.show_id);
            return (
              <tr
                key={show.show_id}
                onClick={() => onSelect(show)}
                className="cursor-pointer transition-colors hover:bg-[#DF2531]/15"
              >
                <td className="px-2.5 py-2">
                  <div className="w-8 overflow-hidden border border-white/15">
                    <PosterImage
                      posterPath={show.poster_path}
                      title={show.title}
                      showId={show.show_id}
                      showIdNum={show.show_id_num}
                      size="w92"
                      compact
                    />
                  </div>
                </td>
                <td className="whitespace-nowrap px-2.5 py-2 font-mono text-[11px] text-[#DF2531]">
                  {show.show_id.toUpperCase()}
                </td>
                <td className="max-w-[210px] px-2.5 py-2">
                  <p className="truncate font-bold text-white">{show.title}</p>
                  <p className="truncate text-[10px] text-white/50">{show.listed_in}</p>
                </td>
                <td className="whitespace-nowrap px-2.5 py-2">
                  <span className="inline-block whitespace-nowrap rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-white/85">
                    {show.type}
                  </span>
                </td>
                <td className="whitespace-nowrap px-2.5 py-2 tabular-nums font-semibold text-white/90">
                  {show.release_year}
                </td>
                <td className="whitespace-nowrap px-2.5 py-2">
                  <span className="inline-block whitespace-nowrap border border-[#DF2531]/55 bg-[#DF2531]/15 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {show.rating}
                  </span>
                </td>
                <td className="whitespace-nowrap px-2.5 py-2 tabular-nums text-white/85">
                  {show.duration}
                </td>
                <td className="max-w-[115px] truncate px-2.5 py-2 text-white/75">{show.country}</td>
                <td className="hidden whitespace-nowrap px-2.5 py-2 tabular-nums text-white/60 xl:table-cell">
                  {show.date_added}
                </td>
                <td className="px-2.5 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => toggle(show.show_id)}
                    aria-label={saved ? 'Remove from watchlist' : 'Save to watchlist'}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                      saved
                        ? 'border-[#DF2531] bg-[#DF2531] text-white'
                        : 'border-white/20 text-white/60 hover:border-[#DF2531] hover:text-white'
                    }`}
                  >
                    <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
