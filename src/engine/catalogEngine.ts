import type {
  CatalogQuery,
  CatalogQueryResult,
  DurationUnit,
  SearchMatchSpan,
  Show,
  ShowsPayload,
  ShowType,
} from '../types/show';
import { sampleWithoutReplacement } from '../algorithms/sampling';
import {
  binarySearchExact,
  binarySearchRange,
  buildKmpLps,
  kmpContains,
  kmpSearchAll,
  linearSearchAll,
} from '../algorithms/searching';
import { findSimilarShows } from '../algorithms/similarity';
import { countingSort, createShowComparator, mergeSort, quickSort } from '../algorithms/sorting';
import { HashTable, intersectSortedArrays, InvertedIndex, Trie } from '../algorithms/structures';

function splitClean(raw: string): string[] {
  if (!raw || raw === 'Unknown') return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s !== 'Unknown');
}

function isWordBoundaryChar(ch: string): boolean {
  return !/[a-z0-9]/i.test(ch);
}

/**
 * Compute title relevance tier for 'all' scope search (lower = higher priority):
 * 0 = exact title match
 * 1 = title starts with query (prefix match)
 * 2 = title contains query at a word boundary
 * 3 = title contains query as an interior substring
 * null = no title match
 */
function getTitleMatchTier(title: string, lowerTerm: string, lps: Int32Array): number | null {
  const lowerTitle = title.toLowerCase();
  if (lowerTitle === lowerTerm) return 0;
  if (lowerTitle.startsWith(lowerTerm)) return 1;

  const spans = kmpSearchAll(lowerTitle, lowerTerm, false, lps);
  if (spans.length === 0) return null;

  for (let i = 0; i < spans.length; i++) {
    const start = spans[i].start;
    if (start === 0 || isWordBoundaryChar(lowerTitle[start - 1])) {
      return 2;
    }
  }
  return 3;
}

export interface SampleShowsOptions {
  predicate?: (show: Show) => boolean;
  excludeIds?: ReadonlySet<string>;
  distinctBy?: (show: Show) => string;
  /** When true, if excluding recent IDs leaves fewer than `count` items, top up from excluded items */
  fallbackToExcluded?: boolean;
  rng?: () => number;
}

export function hydrateShows(payload: ShowsPayload): Show[] {
  const shows = new Array<Show>(payload.rows.length);
  for (let i = 0; i < payload.rows.length; i++) {
    const r = payload.rows[i];
    shows[i] = {
      show_id: r[0],
      type: r[1] as ShowType,
      title: r[2],
      director: r[3],
      cast: r[4],
      country: r[5],
      date_added: r[6],
      release_year: r[7],
      rating: r[8],
      duration: r[9],
      listed_in: r[10],
      description: r[11],
      duration_value: r[12],
      duration_unit: r[13] as DurationUnit,
      show_id_num: r[14],
      poster_path: r[15] || '',
      genres: splitClean(r[10]),
      countries: splitClean(r[5]),
      directors: splitClean(r[3]),
      actors: splitClean(r[4]),
    };
  }
  return shows;
}

export class CatalogEngine {
  readonly allShows: Show[];
  readonly showsWithPosters: Show[];
  readonly byShowIdNumSorted: Show[];
  readonly byReleaseYearSorted: Show[];
  readonly byTitleSorted: Show[];

  private readonly byShowId: HashTable<Show>;
  private readonly byNumMap: Map<number, Show>;
  private readonly titleTrie: Trie<Show>;

  private readonly typeIndex = new InvertedIndex();
  private readonly genreIndex = new InvertedIndex();
  private readonly countryIndex = new InvertedIndex();
  private readonly directorIndex = new InvertedIndex();
  private readonly castIndex = new InvertedIndex();
  private readonly ratingIndex = new InvertedIndex();

  constructor(shows: Show[]) {
    // Sort canonical array by show_id_num via Counting Sort O(n + k)
    this.byShowIdNumSorted = countingSort(shows, (s) => s.show_id_num, 'asc');
    this.allShows = this.byShowIdNumSorted;
    this.showsWithPosters = linearSearchAll(this.allShows, (s) => s.poster_path.startsWith('/'));

    // Pre-sort by release_year via Counting Sort O(n + k) for Binary Search range queries
    this.byReleaseYearSorted = countingSort(this.allShows, (s) => s.release_year, 'asc');

    // Pre-sort by title via Merge Sort O(n log n) for exact title Binary Search
    this.byTitleSorted = mergeSort(this.allShows, createShowComparator('title', 'asc'));

    this.byShowId = new HashTable<Show>(Math.max(2048, shows.length * 2));
    this.byNumMap = new Map<number, Show>();
    this.titleTrie = new Trie<Show>((s) => s.show_id);

    for (let i = 0; i < this.allShows.length; i++) {
      const s = this.allShows[i];
      this.byShowId.set(s.show_id.toLowerCase(), s);
      this.byNumMap.set(s.show_id_num, s);
      this.titleTrie.insert(s.title, s);

      this.typeIndex.add(s.type, s.show_id_num);
      this.ratingIndex.add(s.rating, s.show_id_num);
      for (let g = 0; g < s.genres.length; g++) this.genreIndex.add(s.genres[g], s.show_id_num);
      for (let c = 0; c < s.countries.length; c++) this.countryIndex.add(s.countries[c], s.show_id_num);
      for (let d = 0; d < s.directors.length; d++) this.directorIndex.add(s.directors[d], s.show_id_num);
      for (let a = 0; a < s.actors.length; a++) this.castIndex.add(s.actors[a], s.show_id_num);
    }
  }

  /** O(1) average lookup via custom Hash Table */
  getById(showId: string): Show | undefined {
    return this.byShowId.get(showId.trim().toLowerCase());
  }

  /** O(log n) lookup via Binary Search on show_id_num */
  findByShowIdNum(showIdNum: number): Show | undefined {
    const idx = binarySearchExact(
      this.byShowIdNumSorted,
      showIdNum,
      (item, target) => item.show_id_num - target,
    );
    return idx >= 0 ? this.byShowIdNumSorted[idx] : undefined;
  }

  /** O(log n) exact title lookup via Binary Search on sorted title array */
  findExactTitle(title: string): Show | undefined {
    const target = title.trim().toLowerCase();
    if (!target) return undefined;
    const idx = binarySearchExact(this.byTitleSorted, target, (item, t) =>
      item.title.toLowerCase().localeCompare(t),
    );
    return idx >= 0 ? this.byTitleSorted[idx] : undefined;
  }

  /** O(L + k) real-time title prefix autocomplete via Trie */
  autocompleteTitles(prefix: string, limit = 8): Show[] {
    return this.titleTrie.searchPrefix(prefix, limit);
  }

  /** O(n log K) similar titles using InvertedIndex candidate pruning + Jaccard + MinHeap */
  getSimilar(show: Show, k = 6): Show[] {
    const candidateIds = this.genreIndex.union(show.genres);
    const candidates: Show[] = [];
    for (let i = 0; i < candidateIds.length; i++) {
      const s = this.byNumMap.get(candidateIds[i]);
      if (s) candidates.push(s);
    }
    const pool = candidates.length >= k + 1 ? candidates : this.allShows;
    return findSimilarShows(show, pool, k).map((entry) => entry.show);
  }

  /** Sort a subset (e.g., Watchlist) using Quick Sort (Median-of-Three) */
  sortWatchlist(items: readonly Show[], field: CatalogQuery['sortBy'], order: CatalogQuery['sortOrder']): Show[] {
    return quickSort(items, createShowComparator(field, order));
  }

  /**
   * Unbiased random sampling from shows with valid TMDB posters via Fisher-Yates Partial Shuffle.
   * Supports subset filtering, session/page exclusion sets, and distinct-key preference.
   */
  sampleShowsWithPosters(count: number, options: SampleShowsOptions = {}): Show[] {
    if (count <= 0) return [];
    const {
      predicate,
      excludeIds,
      distinctBy,
      fallbackToExcluded = true,
      rng,
    } = options;

    const basePool = predicate ? linearSearchAll(this.showsWithPosters, predicate) : this.showsWithPosters;
    if (basePool.length === 0) return [];

    const primary = sampleWithoutReplacement(basePool, count, {
      exclude: excludeIds && excludeIds.size > 0 ? (s) => excludeIds.has(s.show_id) : undefined,
      distinctBy,
      rng,
    });

    if (primary.length >= count || !fallbackToExcluded || !excludeIds || excludeIds.size === 0) {
      return primary;
    }

    // If recent history excluded almost the whole filtered subset, top up cleanly without duplicates
    const alreadyPicked = new Set(primary.map((s) => s.show_id));
    const needed = count - primary.length;
    const extras = sampleWithoutReplacement(basePool, needed, {
      exclude: (s) => alreadyPicked.has(s.show_id),
      distinctBy,
      rng,
    });
    return [...primary, ...extras];
  }

  /**
   * Unified search, multi-facet filter, and sort pipeline powered purely by custom PSDA algorithms.
   */
  query(q: CatalogQuery): CatalogQueryResult {
    const descriptionHighlights = new Map<string, SearchMatchSpan[]>();

    // Step 1: Multi-facet filtering via Inverted Index set intersections
    let facetIds: number[] | null = null;
    const applyFacet = (ids: number[]) => {
      facetIds = facetIds === null ? ids : intersectSortedArrays(facetIds, ids);
    };

    if (q.type !== 'All') {
      applyFacet(Array.from(this.typeIndex.get(q.type)));
    }
    if (q.genres.length > 0) {
      applyFacet(
        q.genreMode === 'and'
          ? this.genreIndex.intersect(q.genres)
          : this.genreIndex.union(q.genres),
      );
    }
    if (q.countries.length > 0) {
      applyFacet(this.countryIndex.union(q.countries));
    }
    if (q.ratings.length > 0) {
      applyFacet(this.ratingIndex.union(q.ratings));
    }
    if (q.director.trim()) {
      const exactDir = this.directorIndex.get(q.director);
      applyFacet(
        exactDir.length > 0
          ? Array.from(exactDir)
          : this.directorIndex.searchTermSubstring(q.director),
      );
    }
    if (q.cast.trim()) {
      const exactCast = this.castIndex.get(q.cast);
      applyFacet(
        exactCast.length > 0
          ? Array.from(exactCast)
          : this.castIndex.searchTermSubstring(q.cast),
      );
    }

    // Step 2: Release year range filter via Binary Search Range Query O(log n + m)
    let candidates: Show[];
    const hasYearBounds = q.yearMin > 1925 || q.yearMax < 2021;

    if (facetIds !== null) {
      candidates = [];
      for (let i = 0; i < (facetIds as number[]).length; i++) {
        const s = this.byNumMap.get((facetIds as number[])[i]);
        if (s && s.release_year >= q.yearMin && s.release_year <= q.yearMax) {
          candidates.push(s);
        }
      }
    } else if (hasYearBounds) {
      candidates = binarySearchRange(
        this.byReleaseYearSorted,
        q.yearMin,
        q.yearMax,
        (item, target) => item.release_year - target,
      );
    } else {
      candidates = this.allShows;
    }

    // Step 3: Duration bounds filter (linear pass on narrowed candidate pool)
    if (q.durationMin !== null || q.durationMax !== null) {
      candidates = linearSearchAll(candidates, (s) => {
        if (q.durationMin !== null && s.duration_value < q.durationMin) return false;
        if (q.durationMax !== null && s.duration_value > q.durationMax) return false;
        return true;
      });
    }

    // Step 4: Text search according to scope (Hash / Binary / Trie / InvertedIndex / KMP / Linear)
    const term = q.q.trim();
    let relevanceTiers: Map<string, number> | null = null;
    if (term.length > 0) {
      const lowerTerm = term.toLowerCase();

      if (q.scope === 'show_id') {
        // Exact Hash Table O(1) or Binary Search O(log n) on show_id_num
        const cleanedNum = Number.parseInt(lowerTerm.replace(/^s/i, ''), 10);
        const exactByHash = this.getById(lowerTerm.startsWith('s') ? lowerTerm : `s${lowerTerm}`);
        const exactByBin = !Number.isNaN(cleanedNum) ? this.findByShowIdNum(cleanedNum) : undefined;
        const found = exactByHash ?? exactByBin;
        if (found) {
          candidates = linearSearchAll(candidates, (s) => s.show_id === found.show_id);
        } else {
          candidates = linearSearchAll(candidates, (s) => s.show_id.toLowerCase().includes(lowerTerm));
        }
      } else if (q.scope === 'title') {
        const lps = buildKmpLps(lowerTerm);
        candidates = linearSearchAll(candidates, (s) => kmpContains(s.title, lowerTerm, true, lps));
      } else if (q.scope === 'director') {
        const dirIds = new Set(this.directorIndex.searchTermSubstring(term));
        candidates = linearSearchAll(candidates, (s) => dirIds.has(s.show_id_num));
      } else if (q.scope === 'cast') {
        const castIds = new Set(this.castIndex.searchTermSubstring(term));
        candidates = linearSearchAll(candidates, (s) => castIds.has(s.show_id_num));
      } else if (q.scope === 'description') {
        const lps = buildKmpLps(lowerTerm);
        const matched: Show[] = [];
        for (let i = 0; i < candidates.length; i++) {
          const s = candidates[i];
          const spans = kmpSearchAll(s.description, lowerTerm, true, lps);
          if (spans.length > 0) {
            matched.push(s);
            descriptionHighlights.set(s.show_id, spans);
          }
        }
        candidates = matched;
      } else {
        // Scope 'all': KMP on title & description + metadata checks with Title-first relevance tiers
        const lps = buildKmpLps(lowerTerm);
        const matched: Show[] = [];
        relevanceTiers = new Map<string, number>();

        for (let i = 0; i < candidates.length; i++) {
          const s = candidates[i];
          const exactIdMatch = s.show_id.toLowerCase() === lowerTerm;
          const titleTier = getTitleMatchTier(s.title, lowerTerm, lps);
          const metadataMatch =
            s.director.toLowerCase().includes(lowerTerm) ||
            s.cast.toLowerCase().includes(lowerTerm) ||
            s.country.toLowerCase().includes(lowerTerm) ||
            s.listed_in.toLowerCase().includes(lowerTerm);
          const descSpans = kmpSearchAll(s.description, lowerTerm, true, lps);

          let tier: number | null = null;
          if (exactIdMatch) {
            tier = 0;
          } else if (titleTier !== null) {
            tier = titleTier;
          } else if (metadataMatch) {
            tier = 4;
          } else if (descSpans.length > 0) {
            tier = 5;
          }

          if (tier !== null) {
            matched.push(s);
            relevanceTiers.set(s.show_id, tier);
            if (descSpans.length > 0) {
              descriptionHighlights.set(s.show_id, descSpans);
            }
          }
        }
        candidates = matched;
      }
    }

    // Step 5: Sorting via custom PSDA algorithms (Counting Sort for release_year, Merge Sort for stable multi-key)
    let sorted: Show[];
    if (q.sortBy === 'release_year') {
      sorted = countingSort(candidates, (s) => s.release_year, q.sortOrder);
    } else if (q.sortBy === 'show_id_num') {
      sorted = countingSort(candidates, (s) => s.show_id_num, q.sortOrder);
    } else {
      sorted = mergeSort(candidates, createShowComparator(q.sortBy, q.sortOrder));
    }

    // Step 5b: Preserve Title-first relevance buckets for 'all' scope via Stable Counting Sort O(n + k)
    if (relevanceTiers !== null && sorted.length > 1) {
      const tiers = relevanceTiers;
      sorted = countingSort(sorted, (s) => tiers.get(s.show_id) ?? 5, 'asc');
    }

    return {
      items: sorted,
      total: sorted.length,
      descriptionHighlights,
    };
  }
}
