import React, { useMemo, useState } from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import type { CatalogQuery, FacetItem, ShowType } from '../../types/show';

interface FilterPanelProps {
  query: CatalogQuery;
  genresFacet: FacetItem[];
  countriesFacet: FacetItem[];
  ratingsFacet: FacetItem[];
  onChange: (patch: Partial<CatalogQuery>) => void;
  onReset: () => void;
  onCloseMobile?: () => void;
}

const RATING_GROUPS = [
  { label: 'Kids', ratings: ['TV-Y', 'TV-Y7', 'TV-Y7-FV', 'G', 'TV-G'] },
  { label: 'Teen', ratings: ['PG', 'PG-13', 'TV-PG', 'TV-14'] },
  { label: 'Mature', ratings: ['R', 'NC-17', 'TV-MA'] },
];

const YEAR_PRESETS = [
  { label: 'Classic', min: 1925, max: 1989 },
  { label: '90s', min: 1990, max: 1999 },
  { label: '2000s', min: 2000, max: 2009 },
  { label: '2010s', min: 2010, max: 2019 },
  { label: '2020–21', min: 2020, max: 2021 },
];

export const FilterPanel: React.FC<FilterPanelProps> = ({
  query,
  genresFacet,
  countriesFacet,
  ratingsFacet,
  onChange,
  onReset,
  onCloseMobile,
}) => {
  const [genreSearch, setGenreSearch] = useState('');
  const [countrySearch, setCountrySearch] = useState('');

  const visibleGenres = useMemo(() => {
    const q = genreSearch.trim().toLowerCase();
    return q ? genresFacet.filter((g) => g.name.toLowerCase().includes(q)) : genresFacet;
  }, [genresFacet, genreSearch]);

  const visibleCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    return q ? countriesFacet.filter((c) => c.name.toLowerCase().includes(q)) : countriesFacet.slice(0, 35);
  }, [countriesFacet, countrySearch]);

  const toggleItem = (list: string[], value: string): string[] =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value];

  const isMovieOnly = query.type === 'Movie';
  const isTvOnly = query.type === 'TV Show';
  const durationUpperLimit = isTvOnly ? 17 : 312;

  return (
    <div className="space-y-6 text-sm text-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/15 pb-3">
        <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#DF2531]">
          Filters
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-white/65 hover:text-[#DF2531]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded p-1 text-white/70 hover:bg-white/10 lg:hidden"
              aria-label="Close filters"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Type Segmented Toggle */}
      <div>
        <label className="block text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/70">
          Format
        </label>
        <div className="mt-2 grid grid-cols-3 border border-white/15 bg-black p-1">
          {(['All', 'Movie', 'TV Show'] as ('All' | ShowType)[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() =>
                onChange({
                  type: t,
                  durationMin: null,
                  durationMax: null,
                })
              }
              className={`py-1.5 text-[11px] font-extrabold uppercase tracking-wider transition-colors ${
                query.type === t
                  ? 'bg-[#DF2531] text-white'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Release Year Range */}
      <div>
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/70">
            Release Year
          </label>
          <span className="font-mono text-xs font-bold text-[#DF2531] tabular-nums">
            {query.yearMin} – {query.yearMax}
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <input
            type="number"
            min={1925}
            max={query.yearMax}
            value={query.yearMin}
            onChange={(e) => {
              const v = Math.max(1925, Math.min(query.yearMax, Number(e.target.value) || 1925));
              onChange({ yearMin: v });
            }}
            className="w-full border border-white/15 bg-black px-2.5 py-1.5 font-mono text-xs text-white focus:border-[#DF2531] focus:outline-none"
            aria-label="Minimum release year"
          />
          <input
            type="number"
            min={query.yearMin}
            max={2021}
            value={query.yearMax}
            onChange={(e) => {
              const v = Math.min(2021, Math.max(query.yearMin, Number(e.target.value) || 2021));
              onChange({ yearMax: v });
            }}
            className="w-full border border-white/15 bg-black px-2.5 py-1.5 font-mono text-xs text-white focus:border-[#DF2531] focus:outline-none"
            aria-label="Maximum release year"
          />
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {YEAR_PRESETS.map((p) => {
            const active = query.yearMin === p.min && query.yearMax === p.max;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() =>
                  onChange(active ? { yearMin: 1925, yearMax: 2021 } : { yearMin: p.min, yearMax: p.max })
                }
                className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                  active
                    ? 'border-[#DF2531] bg-[#DF2531] text-white'
                    : 'border-white/15 text-white/65 hover:border-[#DF2531]/65 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Adaptive Duration Filter */}
      <div>
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/70">
            Duration {isMovieOnly ? '(Minutes)' : isTvOnly ? '(Seasons)' : ''}
          </label>
          {(query.durationMin !== null || query.durationMax !== null) && (
            <button
              type="button"
              onClick={() => onChange({ durationMin: null, durationMax: null })}
              className="text-[10px] font-bold text-[#DF2531] hover:underline"
            >
              Clear
            </button>
          )}
        </div>

        {query.type === 'All' ? (
          <p className="mt-1.5 text-[11px] text-white/50">
            Select <span className="font-bold text-white/75">Movie</span> or{' '}
            <span className="font-bold text-white/75">TV Show</span> above to filter accurately by
            minutes or seasons.
          </p>
        ) : (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              max={durationUpperLimit}
              placeholder={isTvOnly ? 'Min (1)' : 'Min (3)'}
              value={query.durationMin ?? ''}
              onChange={(e) =>
                onChange({ durationMin: e.target.value ? Number(e.target.value) : null })
              }
              className="w-full border border-white/15 bg-black px-2.5 py-1.5 font-mono text-xs text-white placeholder:text-white/35 focus:border-[#DF2531] focus:outline-none"
            />
            <input
              type="number"
              min={1}
              max={durationUpperLimit}
              placeholder={isTvOnly ? 'Max (17)' : 'Max (312)'}
              value={query.durationMax ?? ''}
              onChange={(e) =>
                onChange({ durationMax: e.target.value ? Number(e.target.value) : null })
              }
              className="w-full border border-white/15 bg-black px-2.5 py-1.5 font-mono text-xs text-white placeholder:text-white/35 focus:border-[#DF2531] focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Genres (Multi-Select + OR / AND Toggle via Inverted Index) */}
      <div>
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/70">
            Genres {query.genres.length > 0 && `(${query.genres.length})`}
          </label>
          <div className="inline-flex overflow-hidden rounded border border-white/15 text-[10px] font-extrabold">
            <button
              type="button"
              onClick={() => onChange({ genreMode: 'or' })}
              className={`px-2 py-0.5 ${
                query.genreMode === 'or' ? 'bg-[#DF2531] text-white' : 'text-white/55 hover:text-white'
              }`}
              title="Match any selected genre (Union)"
            >
              ANY
            </button>
            <button
              type="button"
              onClick={() => onChange({ genreMode: 'and' })}
              className={`px-2 py-0.5 ${
                query.genreMode === 'and' ? 'bg-[#DF2531] text-white' : 'text-white/55 hover:text-white'
              }`}
              title="Match all selected genres (Intersection)"
            >
              ALL
            </button>
          </div>
        </div>

        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-white/40" />
          <input
            type="text"
            value={genreSearch}
            onChange={(e) => setGenreSearch(e.target.value)}
            placeholder="Filter 42 genres..."
            className="w-full border border-white/15 bg-black py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-white/40 focus:border-[#DF2531] focus:outline-none"
          />
        </div>

        <div className="mt-2 max-h-44 space-y-1 overflow-y-auto pr-1">
          {visibleGenres.map((g) => {
            const checked = query.genres.includes(g.name);
            return (
              <label
                key={g.name}
                className={`flex cursor-pointer items-center justify-between rounded px-2 py-1 text-xs transition-colors ${
                  checked ? 'bg-[#DF2531]/25 text-white' : 'text-white/75 hover:bg-white/5'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onChange({ genres: toggleItem(query.genres, g.name) })}
                    className="accent-[#DF2531]"
                  />
                  <span className="truncate">{g.name}</span>
                </span>
                <span className="ml-2 font-mono text-[10px] text-white/45 tabular-nums">
                  {g.count}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Ratings */}
      <div>
        <label className="block text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/70">
          Age Rating {query.ratings.length > 0 && `(${query.ratings.length})`}
        </label>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {RATING_GROUPS.map((grp) => {
            const allSelected = grp.ratings.every((r) => query.ratings.includes(r));
            return (
              <button
                key={grp.label}
                type="button"
                onClick={() => {
                  if (allSelected) {
                    onChange({ ratings: query.ratings.filter((r) => !grp.ratings.includes(r)) });
                  } else {
                    const merged = Array.from(new Set([...query.ratings, ...grp.ratings]));
                    onChange({ ratings: merged });
                  }
                }}
                className={`rounded border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                  allSelected
                    ? 'border-[#DF2531] bg-[#DF2531] text-white'
                    : 'border-white/20 text-white/70 hover:border-[#DF2531]'
                }`}
              >
                {grp.label}
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {ratingsFacet.map((r) => {
            const active = query.ratings.includes(r.name);
            return (
              <button
                key={r.name}
                type="button"
                onClick={() => onChange({ ratings: toggleItem(query.ratings, r.name) })}
                className={`rounded px-2 py-1 text-[11px] font-bold transition-colors ${
                  active
                    ? 'bg-[#DF2531] text-white'
                    : 'border border-white/15 bg-black text-white/75 hover:border-[#DF2531]/65'
                }`}
              >
                {r.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Countries */}
      <div>
        <label className="block text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/70">
          Country {query.countries.length > 0 && `(${query.countries.length})`}
        </label>

        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-white/40" />
          <input
            type="text"
            value={countrySearch}
            onChange={(e) => setCountrySearch(e.target.value)}
            placeholder="Search 122 countries..."
            className="w-full border border-white/15 bg-black py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-white/40 focus:border-[#DF2531] focus:outline-none"
          />
        </div>

        <div className="mt-2 max-h-44 space-y-1 overflow-y-auto pr-1">
          {visibleCountries.map((c) => {
            const checked = query.countries.includes(c.name);
            return (
              <label
                key={c.name}
                className={`flex cursor-pointer items-center justify-between rounded px-2 py-1 text-xs transition-colors ${
                  checked ? 'bg-[#DF2531]/25 text-white' : 'text-white/75 hover:bg-white/5'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onChange({ countries: toggleItem(query.countries, c.name) })}
                    className="accent-[#DF2531]"
                  />
                  <span className="truncate">{c.name}</span>
                </span>
                <span className="ml-2 font-mono text-[10px] text-white/45 tabular-nums">
                  {c.count}
                </span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
};
