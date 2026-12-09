import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, Clock, Film, Globe, Image, Tag, Tv, Users } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';

const TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: '#0A0A0A',
  border: '1px solid rgba(223, 37, 49, 0.7)',
  borderRadius: '4px',
  color: '#FFFFFF',
  fontSize: '12px',
};

export const InsightsPage: React.FC = () => {
  const { summary, loadingSummary } = useCatalog();
  const navigate = useNavigate();

  if (loadingSummary || !summary) {
    return (
      <div className="min-h-screen bg-black px-4 py-20 text-center text-white/60">
        Loading catalog analytics...
      </div>
    );
  }

  const { totals, charts } = summary;

  // Release year chart focused on 1980–2021 (while showing full range in subtitle)
  const releaseChartData = charts.releaseYears.filter((d) => d.year >= 1980);

  const kpis = [
    { label: 'Total Titles', value: totals.all.toLocaleString(), sub: `${totals.minYear}–${totals.maxYear}`, icon: Film },
    { label: 'Movies', value: totals.movies.toLocaleString(), sub: `${totals.moviePct}% of archive`, icon: Film },
    { label: 'TV Shows', value: totals.tvShows.toLocaleString(), sub: `${totals.tvPct}% of archive`, icon: Tv },
    { label: 'TMDB Posters', value: `${totals.posterCoveragePct}%`, sub: `${totals.withPoster.toLocaleString()} artwork URLs`, icon: Image },
    { label: 'Median Movie', value: `${totals.medianMovieDuration} min`, sub: `Range ${totals.minMovieDuration}–${totals.maxMovieDuration} min`, icon: Clock },
    { label: 'Countries', value: totals.uniqueCountries.toLocaleString(), sub: 'Excluding Unknown', icon: Globe },
    { label: 'Curated Genres', value: totals.uniqueGenres.toLocaleString(), sub: 'Multi-genre indexed', icon: Tag },
    { label: 'Unique Cast', value: totals.uniqueActors.toLocaleString(), sub: `${totals.uniqueDirectors.toLocaleString()} directors`, icon: Users },
  ];

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Editorial Crimson Banner */}
      <section className="bg-[#DF2531] text-black border-b border-black/20">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em]">03 // INSIGHTS</p>
          <div className="mt-2 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <h1 className="font-display text-5xl uppercase leading-[0.9] tracking-tight sm:text-6xl">
              CATALOG ANALYTICS
            </h1>
            <p className="max-w-md text-sm font-semibold text-black/85">
              Visual distribution of all{' '}
              <span className="font-extrabold tabular-nums">{totals.all.toLocaleString()}</span>{' '}
              Netflix titles across release decades, countries, genres, ratings, durations, and top
              creators. Click any bar or creator to jump directly into the filtered catalog.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
        {/* KPI Strip */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="border border-white/15 bg-[#080808] p-4 transition-colors hover:border-[#DF2531]/70"
              >
                <div className="flex items-center justify-between text-[#DF2531]">
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/60">
                    {kpi.label}
                  </span>
                  <Icon className="h-4 w-4" />
                </div>
                <p className="mt-2 font-display text-3xl text-white tabular-nums">{kpi.value}</p>
                <p className="mt-1 text-[11px] font-medium text-white/50 tabular-nums">{kpi.sub}</p>
              </div>
            );
          })}
        </section>

        {/* Row 1: Catalog Growth Over Time (date_added) & Release Year Distribution */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="border border-white/15 bg-[#080808] p-5">
            <div className="mb-4 flex items-end justify-between border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#DF2531]">
                  DATE ADDED TREND
                </p>
                <h2 className="font-display text-2xl uppercase tracking-tight">
                  CATALOG GROWTH (2008–2021)
                </h2>
              </div>
              <span className="font-mono text-xs text-white/50">01</span>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={charts.addedGrowth} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="crimsonGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#DF2531" stopOpacity={0.75} />
                      <stop offset="95%" stopColor="#DF2531" stopOpacity={0.05} />
                    </linearGradient>
                    <linearGradient id="whiteGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FFFFFF" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#FFFFFF" stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="year" stroke="#999" fontSize={11} />
                  <YAxis stroke="#999" fontSize={11} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Area
                    type="monotone"
                    dataKey="movies"
                    name="Movies"
                    stroke="#DF2531"
                    strokeWidth={2}
                    fill="url(#crimsonGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="tvShows"
                    name="TV Shows"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                    fill="url(#whiteGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="border border-white/15 bg-[#080808] p-5">
            <div className="mb-4 flex items-end justify-between border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#DF2531]">
                  RELEASE YEAR DISTRIBUTION
                </p>
                <h2 className="font-display text-2xl uppercase tracking-tight">
                  MODERN ERA (1980–2021)
                </h2>
              </div>
              <span className="font-mono text-xs text-white/50">02</span>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={releaseChartData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="year" stroke="#999" fontSize={11} />
                  <YAxis stroke="#999" fontSize={11} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar
                    dataKey="count"
                    name="Titles"
                    fill="#DF2531"
                    radius={[2, 2, 0, 0]}
                    className="cursor-pointer"
                    onClick={(data) => {
                      if (data?.year) {
                        navigate(`/catalog?yearMin=${data.year}&yearMax=${data.year}`);
                      }
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* Row 2: Top 10 Countries & Top 10 Genres (Interactive Click-to-Filter) */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="border border-white/15 bg-[#080808] p-5">
            <div className="mb-4 flex items-end justify-between border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#DF2531]">
                  GLOBAL FOOTPRINT (CLICK TO FILTER)
                </p>
                <h2 className="font-display text-2xl uppercase tracking-tight">
                  TOP 10 PRODUCTION COUNTRIES
                </h2>
              </div>
              <span className="font-mono text-xs text-white/50">03</span>
            </div>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={charts.topCountries}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" horizontal={false} />
                  <XAxis type="number" stroke="#999" fontSize={11} />
                  <YAxis dataKey="name" type="category" stroke="#DDD" fontSize={11} width={105} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar
                    dataKey="count"
                    name="Titles"
                    radius={[0, 3, 3, 0]}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      if (entry?.name) navigate(`/catalog?country=${encodeURIComponent(entry.name)}`);
                    }}
                  >
                    {charts.topCountries.map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={idx === 0 ? '#DF2531' : idx < 3 ? 'rgba(223, 37, 49, 0.72)' : 'rgba(223, 37, 49, 0.48)'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="border border-white/15 bg-[#080808] p-5">
            <div className="mb-4 flex items-end justify-between border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#DF2531]">
                  CURATED CATEGORIES (CLICK TO FILTER)
                </p>
                <h2 className="font-display text-2xl uppercase tracking-tight">TOP 10 GENRES</h2>
              </div>
              <span className="font-mono text-xs text-white/50">04</span>
            </div>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={charts.topGenres}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" horizontal={false} />
                  <XAxis type="number" stroke="#999" fontSize={11} />
                  <YAxis dataKey="name" type="category" stroke="#DDD" fontSize={11} width={145} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar
                    dataKey="count"
                    name="Titles"
                    radius={[0, 3, 3, 0]}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      if (entry?.name) navigate(`/catalog?genre=${encodeURIComponent(entry.name)}`);
                    }}
                  >
                    {charts.topGenres.map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={idx === 0 ? '#DF2531' : idx < 3 ? 'rgba(223, 37, 49, 0.72)' : 'rgba(223, 37, 49, 0.48)'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* Row 3: Ratings + Movie Duration + TV Seasons */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="border border-white/15 bg-[#080808] p-5">
            <div className="mb-4 border-b border-white/10 pb-3">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#DF2531]">
                AUDIENCE TIERS
              </p>
              <h2 className="font-display text-2xl uppercase tracking-tight">AGE RATINGS</h2>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.ratings.slice(0, 10)} margin={{ top: 4, right: 8, left: -16, bottom: 20 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke="#AAA" fontSize={10} angle={-35} textAnchor="end" interval={0} />
                  <YAxis stroke="#999" fontSize={10} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar
                    dataKey="count"
                    name="Titles"
                    fill="#DF2531"
                    className="cursor-pointer"
                    onClick={(entry) => {
                      if (entry?.name) navigate(`/catalog?rating=${encodeURIComponent(entry.name)}`);
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="border border-white/15 bg-[#080808] p-5">
            <div className="mb-4 border-b border-white/10 pb-3">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#DF2531]">
                MOVIE RUNTIME (MINUTES)
              </p>
              <h2 className="font-display text-2xl uppercase tracking-tight">MOVIE DURATION</h2>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.movieDurations} margin={{ top: 4, right: 8, left: -16, bottom: 20 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="#AAA" fontSize={10} angle={-25} textAnchor="end" interval={0} />
                  <YAxis stroke="#999" fontSize={10} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="count" name="Movies" fill="#FFFFFF" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="border border-white/15 bg-[#080808] p-5">
            <div className="mb-4 border-b border-white/10 pb-3">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#DF2531]">
                SERIES LENGTH (SEASONS)
              </p>
              <h2 className="font-display text-2xl uppercase tracking-tight">TV SHOW SEASONS</h2>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.tvSeasons} margin={{ top: 4, right: 8, left: -16, bottom: 20 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="#AAA" fontSize={10} angle={-25} textAnchor="end" interval={0} />
                  <YAxis stroke="#999" fontSize={10} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="count" name="TV Shows" fill="rgba(223, 37, 49, 0.78)" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* Row 4: Top 10 Directors & Top 10 Cast Leaderboards */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="border border-white/15 bg-[#080808] p-5">
            <div className="mb-4 border-b border-white/10 pb-3">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#DF2531]">
                MOST PROLIFIC FILMMAKERS
              </p>
              <h2 className="font-display text-2xl uppercase tracking-tight">TOP 10 DIRECTORS</h2>
            </div>
            <ul className="divide-y divide-white/10">
              {charts.topDirectors.map((d, idx) => (
                <li key={d.name}>
                  <button
                    type="button"
                    onClick={() => navigate(`/catalog?director=${encodeURIComponent(d.name)}`)}
                    className="group flex w-full items-center justify-between py-2.5 text-left transition-colors hover:bg-[#DF2531]/15 px-2"
                  >
                    <span className="flex items-center gap-3">
                      <span className="w-6 font-mono text-xs font-bold text-[#DF2531] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-sm font-bold text-white group-hover:text-[#DF2531]">
                        {d.name}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-white/65 tabular-nums">
                      {d.count} titles
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#DF2531] opacity-0 transition-opacity group-hover:opacity-100" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="border border-white/15 bg-[#080808] p-5">
            <div className="mb-4 border-b border-white/10 pb-3">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#DF2531]">
                MOST FEATURED PERFORMERS
              </p>
              <h2 className="font-display text-2xl uppercase tracking-tight">TOP 10 CAST</h2>
            </div>
            <ul className="divide-y divide-white/10">
              {charts.topCast.map((a, idx) => (
                <li key={a.name}>
                  <button
                    type="button"
                    onClick={() => navigate(`/catalog?cast=${encodeURIComponent(a.name)}`)}
                    className="group flex w-full items-center justify-between py-2.5 text-left transition-colors hover:bg-[#DF2531]/15 px-2"
                  >
                    <span className="flex items-center gap-3">
                      <span className="w-6 font-mono text-xs font-bold text-[#DF2531] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-sm font-bold text-white group-hover:text-[#DF2531]">
                        {a.name}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-white/65 tabular-nums">
                      {a.count} titles
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#DF2531] opacity-0 transition-opacity group-hover:opacity-100" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
};
