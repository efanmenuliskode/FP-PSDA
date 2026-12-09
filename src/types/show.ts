export type ShowType = 'Movie' | 'TV Show';
export type DurationUnit = 'min' | 'Season';

export interface Show {
  show_id: string;
  type: ShowType;
  title: string;
  director: string;
  cast: string;
  country: string;
  date_added: string;
  release_year: number;
  rating: string;
  duration: string;
  listed_in: string;
  description: string;
  duration_value: number;
  duration_unit: DurationUnit;
  show_id_num: number;
  poster_path: string;
  // Pre-parsed multi-value fields for fast algorithms & UI rendering
  genres: string[];
  countries: string[];
  directors: string[];
  actors: string[];
}

export type ShowTuple = [
  string, // 0: show_id
  string, // 1: type
  string, // 2: title
  string, // 3: director
  string, // 4: cast
  string, // 5: country
  string, // 6: date_added
  number, // 7: release_year
  string, // 8: rating
  string, // 9: duration
  string, // 10: listed_in
  string, // 11: description
  number, // 12: duration_value
  string, // 13: duration_unit
  number, // 14: show_id_num
  string, // 15: poster_path
];

export interface ShowsPayload {
  cols: string[];
  rows: ShowTuple[];
}

export interface CompactCardShow {
  show_id: string;
  show_id_num: number;
  type: ShowType;
  title: string;
  release_year: number;
  date_added: string;
  rating: string;
  duration: string;
  country: string;
  listed_in: string;
  poster_path: string;
}

export interface FacetItem {
  name: string;
  count: number;
}

export interface SummaryPayload {
  generatedAt: string;
  totals: {
    all: number;
    movies: number;
    tvShows: number;
    moviePct: number;
    tvPct: number;
    withPoster: number;
    withoutPoster: number;
    posterCoveragePct: number;
    uniqueGenres: number;
    uniqueCountries: number;
    uniqueDirectors: number;
    uniqueActors: number;
    minYear: number;
    maxYear: number;
    medianMovieDuration: number;
    minMovieDuration: number;
    maxMovieDuration: number;
    minTvSeasons: number;
    maxTvSeasons: number;
  };
  facets: {
    genres: FacetItem[];
    countries: FacetItem[];
    ratings: FacetItem[];
  };
  charts: {
    addedGrowth: { year: number; movies: number; tvShows: number; total: number }[];
    releaseYears: { year: number; count: number }[];
    topCountries: FacetItem[];
    topGenres: FacetItem[];
    ratings: FacetItem[];
    movieDurations: { label: string; count: number }[];
    tvSeasons: { label: string; count: number }[];
    topDirectors: FacetItem[];
    topCast: FacetItem[];
  };
  featured: {
    heroMosaic: CompactCardShow[];
    freshlyAdded: CompactCardShow[];
    curatedLatest: CompactCardShow[];
    curatedGlobal: CompactCardShow[];
    curatedClassics: CompactCardShow[];
  };
}

export type SearchScope = 'all' | 'title' | 'director' | 'cast' | 'description' | 'show_id';

export type SortField =
  | 'show_id_num'
  | 'title'
  | 'release_year'
  | 'date_added'
  | 'duration_value';

export type SortOrder = 'asc' | 'desc';

export type SortAlgorithmName = 'merge' | 'quick' | 'counting';

export interface CatalogQuery {
  q: string;
  scope: SearchScope;
  type: 'All' | ShowType;
  genres: string[];
  genreMode: 'or' | 'and';
  countries: string[];
  ratings: string[];
  director: string;
  cast: string;
  yearMin: number;
  yearMax: number;
  durationMin: number | null;
  durationMax: number | null;
  sortBy: SortField;
  sortOrder: SortOrder;
}

export interface SearchMatchSpan {
  start: number;
  end: number;
}

export interface CatalogQueryResult {
  items: Show[];
  total: number;
  descriptionHighlights: Map<string, SearchMatchSpan[]>;
}
