import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const POSTERS_CSV = path.join(ROOT_DIR, 'data', 'data_clean_posters.csv');
const CLEAN_CSV = path.join(ROOT_DIR, 'data', 'data_clean.csv');
const CACHE_CSV = path.join(ROOT_DIR, 'data', 'posters_cache.csv');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'data');

const TMDB_PREFIX_RE = /^https?:\/\/image\.tmdb\.org\/t\/p\/[^/]+/;

/**
 * RFC-4180 compliant streaming CSV parser supporting quoted fields,
 * escaped double quotes (""), and embedded newlines inside quotes.
 */
function parseCSV(content) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];

    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        if (content[i + 1] === '\n') i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  if (rows.length === 0) return [];
  const header = rows[0].map((h) => h.replace(/^\uFEFF/, '').trim());
  const records = [];

  for (let r = 1; r < rows.length; r++) {
    const values = rows[r];
    if (values.length === 1 && values[0].trim() === '') continue;
    const obj = {};
    for (let c = 0; c < header.length; c++) {
      obj[header[c]] = values[c] ?? '';
    }
    records.push(obj);
  }
  return records;
}

function normalizePosterPath(rawUrl) {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (TMDB_PREFIX_RE.test(trimmed)) {
    return trimmed.replace(TMDB_PREFIX_RE, '');
  }
  if (trimmed.startsWith('/')) return trimmed;
  return trimmed;
}

function splitMulti(value) {
  if (!value || value === 'Unknown') return [];
  return value
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s !== 'Unknown');
}

function incrementMap(map, key) {
  map.set(key, (map.get(key) || 0) + 1);
}

function topEntries(map, limit) {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

function main() {
  let rawRecords = [];

  if (fs.existsSync(POSTERS_CSV)) {
    rawRecords = parseCSV(fs.readFileSync(POSTERS_CSV, 'utf8'));
  } else if (fs.existsSync(CLEAN_CSV)) {
    rawRecords = parseCSV(fs.readFileSync(CLEAN_CSV, 'utf8'));
    if (fs.existsSync(CACHE_CSV)) {
      const cacheRows = parseCSV(fs.readFileSync(CACHE_CSV, 'utf8'));
      const posterMap = new Map(cacheRows.map((r) => [r.show_id, r.poster_url || '']));
      for (const rec of rawRecords) {
        rec.poster_url = posterMap.get(rec.show_id) || '';
      }
    }
  } else {
    throw new Error('Dataset CSV not found in data/data_clean_posters.csv or data/data_clean.csv');
  }

  const tupleRows = [];
  const genreCounts = new Map();
  const countryCounts = new Map();
  const directorCounts = new Map();
  const castCounts = new Map();
  const ratingCounts = new Map();
  const releaseYearCounts = new Map();
  const addedYearTypeCounts = new Map();
  const movieDurations = [];
  const tvSeasons = [];

  let movieCount = 0;
  let tvCount = 0;
  let withPosterCount = 0;
  let minYear = Infinity;
  let maxYear = -Infinity;
  let minMovieDur = Infinity;
  let maxMovieDur = -Infinity;
  let minTvSeasons = Infinity;
  let maxTvSeasons = -Infinity;

  const normalizedShows = [];

  for (const r of rawRecords) {
    const showId = (r.show_id || '').trim();
    const type = (r.type || '').trim();
    const title = (r.title || '').trim();
    const director = (r.director || 'Unknown').trim() || 'Unknown';
    const cast = (r.cast || 'Unknown').trim() || 'Unknown';
    const country = (r.country || 'Unknown').trim() || 'Unknown';
    const dateAdded = (r.date_added || '').trim();
    const releaseYear = Number.parseInt(r.release_year, 10) || 0;
    const rating = (r.rating || 'Not Rated').trim() || 'Not Rated';
    const duration = (r.duration || '').trim();
    const listedIn = (r.listed_in || '').trim();
    const description = (r.description || '').trim();
    const durationValue = Number.parseInt(r.duration_value, 10) || 0;
    const durationUnit = (r.duration_unit || '').trim();
    const showIdNum = Number.parseInt(r.show_id_num, 10) || 0;
    const posterPath = normalizePosterPath(r.poster_url);

    if (posterPath) withPosterCount++;

    if (type === 'Movie') {
      movieCount++;
      movieDurations.push(durationValue);
      if (durationValue < minMovieDur) minMovieDur = durationValue;
      if (durationValue > maxMovieDur) maxMovieDur = durationValue;
    } else {
      tvCount++;
      tvSeasons.push(durationValue);
      if (durationValue < minTvSeasons) minTvSeasons = durationValue;
      if (durationValue > maxTvSeasons) maxTvSeasons = durationValue;
    }

    if (releaseYear > 0) {
      if (releaseYear < minYear) minYear = releaseYear;
      if (releaseYear > maxYear) maxYear = releaseYear;
      incrementMap(releaseYearCounts, releaseYear);
    }

    const addedYear = Number.parseInt(dateAdded.slice(0, 4), 10);
    if (addedYear > 0) {
      const entry = addedYearTypeCounts.get(addedYear) || { year: addedYear, movies: 0, tvShows: 0, total: 0 };
      if (type === 'Movie') entry.movies++;
      else entry.tvShows++;
      entry.total++;
      addedYearTypeCounts.set(addedYear, entry);
    }

    incrementMap(ratingCounts, rating);
    for (const g of splitMulti(listedIn)) incrementMap(genreCounts, g);
    for (const c of splitMulti(country)) incrementMap(countryCounts, c);
    for (const d of splitMulti(director)) incrementMap(directorCounts, d);
    for (const a of splitMulti(cast)) incrementMap(castCounts, a);

    tupleRows.push([
      showId,
      type,
      title,
      director,
      cast,
      country,
      dateAdded,
      releaseYear,
      rating,
      duration,
      listedIn,
      description,
      durationValue,
      durationUnit,
      showIdNum,
      posterPath,
    ]);

    normalizedShows.push({
      show_id: showId,
      type,
      title,
      director,
      cast,
      country,
      date_added: dateAdded,
      release_year: releaseYear,
      rating,
      duration,
      listed_in: listedIn,
      description,
      duration_value: durationValue,
      duration_unit: durationUnit,
      show_id_num: showIdNum,
      poster_path: posterPath,
    });
  }

  // Median movie duration
  movieDurations.sort((a, b) => a - b);
  const medianMovieDuration = movieDurations[Math.floor(movieDurations.length / 2)] || 0;

  // Movie duration buckets
  const movieBucketDefs = [
    { label: '< 60 min', min: 0, max: 59 },
    { label: '60–89 min', min: 60, max: 89 },
    { label: '90–109 min', min: 90, max: 109 },
    { label: '110–129 min', min: 110, max: 129 },
    { label: '130–149 min', min: 130, max: 149 },
    { label: '150+ min', min: 150, max: 9999 },
  ];
  const movieDurationBuckets = movieBucketDefs.map((b) => ({
    label: b.label,
    count: movieDurations.filter((d) => d >= b.min && d <= b.max).length,
  }));

  // TV Season buckets
  const seasonBucketDefs = [
    { label: '1 Season', min: 1, max: 1 },
    { label: '2 Seasons', min: 2, max: 2 },
    { label: '3 Seasons', min: 3, max: 3 },
    { label: '4–5 Seasons', min: 4, max: 5 },
    { label: '6–9 Seasons', min: 6, max: 9 },
    { label: '10+ Seasons', min: 10, max: 99 },
  ];
  const tvSeasonBuckets = seasonBucketDefs.map((b) => ({
    label: b.label,
    count: tvSeasons.filter((s) => s >= b.min && s <= b.max).length,
  }));

  // Release year distribution (by decade + recent years)
  const releaseYearSeries = [...releaseYearCounts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, count]) => ({ year, count }));

  const addedGrowthSeries = [...addedYearTypeCounts.values()].sort((a, b) => a.year - b.year);

  // Curated poster picks for Home Page (strictly picking items with valid TMDB posters)
  const withPosters = normalizedShows.filter((s) => s.poster_path.startsWith('/'));

  const compactCard = (s) => ({
    show_id: s.show_id,
    show_id_num: s.show_id_num,
    type: s.type,
    title: s.title,
    release_year: s.release_year,
    date_added: s.date_added,
    rating: s.rating,
    duration: s.duration,
    country: s.country,
    listed_in: s.listed_in,
    poster_path: s.poster_path,
  });

  // Hero mosaic: diverse iconic recent shows with crisp posters
  const heroMosaic = withPosters
    .filter((s) => s.release_year >= 2019 && s.country !== 'Unknown' && s.description.length > 80)
    .slice(0, 6)
    .map(compactCard);

  // Freshly added rail (sorted by date_added DESC, then show_id_num ASC)
  const freshlyAdded = [...withPosters]
    .sort((a, b) => b.date_added.localeCompare(a.date_added) || a.show_id_num - b.show_id_num)
    .slice(0, 12)
    .map(compactCard);

  // Curated 01 / 02 / 03 spotlight posters
  const curatedLatest = withPosters
    .filter((s) => s.release_year >= 2020 && s.type === 'Movie')
    .slice(0, 3)
    .map(compactCard);

  const globalTargetCountries = ['South Korea', 'Japan', 'India', 'Spain', 'France', 'United Kingdom'];
  const curatedGlobal = [];
  const usedGlobalIds = new Set();
  for (const countryName of globalTargetCountries) {
    const match = withPosters.find(
      (s) => s.country.includes(countryName) && !usedGlobalIds.has(s.show_id) && s.release_year >= 2017,
    );
    if (match) {
      curatedGlobal.push(compactCard(match));
      usedGlobalIds.add(match.show_id);
    }
    if (curatedGlobal.length >= 3) break;
  }

  const curatedClassics = withPosters
    .filter((s) => s.release_year > 0 && s.release_year <= 1995)
    .sort((a, b) => b.release_year - a.release_year)
    .slice(0, 3)
    .map(compactCard);

  const summary = {
    generatedAt: new Date().toISOString(),
    totals: {
      all: tupleRows.length,
      movies: movieCount,
      tvShows: tvCount,
      moviePct: Number(((movieCount / tupleRows.length) * 100).toFixed(1)),
      tvPct: Number(((tvCount / tupleRows.length) * 100).toFixed(1)),
      withPoster: withPosterCount,
      withoutPoster: tupleRows.length - withPosterCount,
      posterCoveragePct: Number(((withPosterCount / tupleRows.length) * 100).toFixed(2)),
      uniqueGenres: genreCounts.size,
      uniqueCountries: countryCounts.size,
      uniqueDirectors: directorCounts.size,
      uniqueActors: castCounts.size,
      minYear,
      maxYear,
      medianMovieDuration,
      minMovieDuration: minMovieDur,
      maxMovieDuration: maxMovieDur,
      minTvSeasons,
      maxTvSeasons,
    },
    facets: {
      genres: [...genreCounts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([name, count]) => ({ name, count })),
      countries: [...countryCounts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([name, count]) => ({ name, count })),
      ratings: [...ratingCounts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([name, count]) => ({ name, count })),
    },
    charts: {
      addedGrowth: addedGrowthSeries,
      releaseYears: releaseYearSeries,
      topCountries: topEntries(countryCounts, 10),
      topGenres: topEntries(genreCounts, 10),
      ratings: topEntries(ratingCounts, 15),
      movieDurations: movieDurationBuckets,
      tvSeasons: tvSeasonBuckets,
      topDirectors: topEntries(directorCounts, 10),
      topCast: topEntries(castCounts, 10),
    },
    featured: {
      heroMosaic,
      freshlyAdded,
      curatedLatest,
      curatedGlobal,
      curatedClassics,
    },
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(OUT_DIR, 'shows.json'),
    JSON.stringify({
      cols: [
        'show_id',
        'type',
        'title',
        'director',
        'cast',
        'country',
        'date_added',
        'release_year',
        'rating',
        'duration',
        'listed_in',
        'description',
        'duration_value',
        'duration_unit',
        'show_id_num',
        'poster_path',
      ],
      rows: tupleRows,
    }),
  );
  fs.writeFileSync(path.join(OUT_DIR, 'summary.json'), JSON.stringify(summary));

  const showsKB = (fs.statSync(path.join(OUT_DIR, 'shows.json')).size / 1024).toFixed(1);
  const summaryKB = (fs.statSync(path.join(OUT_DIR, 'summary.json')).size / 1024).toFixed(1);
  console.log(
    `[build-dataset] Generated ${tupleRows.length} rows (${withPosterCount} posters / ${summary.totals.posterCoveragePct}%) -> shows.json (${showsKB} KB), summary.json (${summaryKB} KB)`,
  );
}

main();
