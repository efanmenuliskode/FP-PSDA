import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { sampleWithoutReplacement } from '../algorithms/sampling';
import {
  binarySearchExact,
  binarySearchRange,
  buildKmpLps,
  kmpContains,
  kmpSearchAll,
  linearSearchAll,
} from '../algorithms/searching';
import { findSimilarShows, jaccardSimilarity } from '../algorithms/similarity';
import { countingSort, createShowComparator, mergeSort, quickSort } from '../algorithms/sorting';
import {
  HashTable,
  intersectSortedArrays,
  InvertedIndex,
  MinHeap,
  Trie,
  unionSortedArrays,
} from '../algorithms/structures';
import { CatalogEngine, hydrateShows } from '../engine/catalogEngine';
import type { ShowsPayload } from '../types/show';

const showsJsonPath = path.resolve(process.cwd(), 'public/data/shows.json');
const payload = JSON.parse(fs.readFileSync(showsJsonPath, 'utf8')) as ShowsPayload;
const allShows = hydrateShows(payload);
const engine = new CatalogEngine(allShows);

describe('PSDA Sorting Algorithms (from scratch)', () => {
  it('mergeSort sorts 8,793 real Netflix titles accurately by title ASC & DESC', () => {
    const asc = mergeSort(allShows, createShowComparator('title', 'asc'));
    expect(asc).toHaveLength(8793);
    for (let i = 1; i < asc.length; i++) {
      expect(asc[i - 1].title.toLowerCase().localeCompare(asc[i].title.toLowerCase())).toBeLessThanOrEqual(0);
    }

    const desc = mergeSort(allShows, createShowComparator('title', 'desc'));
    for (let i = 1; i < desc.length; i++) {
      expect(desc[i - 1].title.toLowerCase().localeCompare(desc[i].title.toLowerCase())).toBeGreaterThanOrEqual(0);
    }
  });

  it('quickSort (Median-of-Three + 3-way) matches mergeSort on duplicate-heavy release_year', () => {
    const cmp = createShowComparator('release_year', 'desc');
    const qSorted = quickSort(allShows, cmp);
    const mSorted = mergeSort(allShows, cmp);
    expect(qSorted).toHaveLength(mSorted.length);
    for (let i = 0; i < qSorted.length; i++) {
      expect(qSorted[i].release_year).toBe(mSorted[i].release_year);
    }
  });

  it('countingSort sorts bounded integers stably for release_year & show_id_num', () => {
    const yearsAsc = countingSort(allShows, (s) => s.release_year, 'asc');
    expect(yearsAsc[0].release_year).toBe(1925);
    expect(yearsAsc[yearsAsc.length - 1].release_year).toBe(2021);
    for (let i = 1; i < yearsAsc.length; i++) {
      expect(yearsAsc[i - 1].release_year).toBeLessThanOrEqual(yearsAsc[i].release_year);
    }

    const idsDesc = countingSort(allShows, (s) => s.show_id_num, 'desc');
    expect(idsDesc[0].show_id_num).toBeGreaterThan(idsDesc[idsDesc.length - 1].show_id_num);
  });

  it('composite duration comparator separates min (Movie) and Season (TV Show)', () => {
    const sorted = mergeSort(allShows, createShowComparator('duration_value', 'desc'));
    const firstSeasonIdx = sorted.findIndex((s) => s.duration_unit === 'Season');
    expect(firstSeasonIdx).toBe(6128);
    expect(sorted[0].duration_unit).toBe('min');
    expect(sorted[0].duration_value).toBe(312);
    expect(sorted[firstSeasonIdx].duration_unit).toBe('Season');
    expect(sorted[firstSeasonIdx].duration_value).toBe(17);
  });
});

describe('PSDA Searching Algorithms & Data Structures (from scratch)', () => {
  it('HashTable provides O(1) lookup for all 8,793 show_ids', () => {
    const table = new HashTable<string>(64);
    for (const s of allShows) {
      table.set(s.show_id, s.title);
    }
    expect(table.size).toBe(8793);
    expect(table.get('s1')).toBe('Dick Johnson Is Dead');
    expect(table.get('s2')).toBe('Blood & Water');
    expect(table.has('s999999')).toBe(false);
  });

  it('Binary Search exact & range queries match exact ground truth', () => {
    const found = engine.findByShowIdNum(1);
    expect(found?.show_id).toBe('s1');
    expect(engine.findByShowIdNum(999999)).toBeUndefined();

    const exactTitle = engine.findExactTitle('Blood & Water');
    expect(exactTitle?.show_id).toBe('s2');

    const idx = binarySearchExact(engine.byShowIdNumSorted, 5, (s, t) => s.show_id_num - t);
    expect(engine.byShowIdNumSorted[idx].show_id).toBe('s5');

    const classics = binarySearchRange(
      engine.byReleaseYearSorted,
      1925,
      1950,
      (s, t) => s.release_year - t,
    );
    const linearClassics = linearSearchAll(
      allShows,
      (s) => s.release_year >= 1925 && s.release_year <= 1950,
    );
    expect(classics.length).toBe(linearClassics.length);
    expect(classics.every((s) => s.release_year >= 1925 && s.release_year <= 1950)).toBe(true);
  });

  it('Trie autocomplete returns relevant prefix and word completions', () => {
    const trie = new Trie<{ id: string; title: string }>((x) => x.id);
    trie.insert('Stranger Things', { id: '1', title: 'Stranger Things' });
    trie.insert('Strange Weather', { id: '2', title: 'Strange Weather' });
    trie.insert('Blood & Water', { id: '3', title: 'Blood & Water' });

    const res = trie.searchPrefix('strang', 5);
    expect(res.map((r) => r.title)).toContain('Stranger Things');
    expect(res.map((r) => r.title)).toContain('Strange Weather');

    const catalogAuto = engine.autocompleteTitles('dick johnson', 5);
    expect(catalogAuto[0]?.show_id).toBe('s1');
  });

  it('KMP substring search builds LPS and finds all exact highlight spans', () => {
    const lps = buildKmpLps('ababaca');
    expect(Array.from(lps)).toEqual([0, 0, 1, 2, 3, 0, 1]);

    const spans = kmpSearchAll('A detective hunts a killer while another detective watches.', 'detective');
    expect(spans).toEqual([
      { start: 2, end: 11 },
      { start: 41, end: 50 },
    ]);
    expect(kmpContains('Cape Town teen sets out', 'cape town')).toBe(true);
    expect(kmpContains('Cape Town teen sets out', 'tokyo')).toBe(false);
  });

  it('InvertedIndex union & intersection perform exact multi-facet set operations', () => {
    expect(intersectSortedArrays([1, 3, 5, 7], [2, 3, 7, 9])).toEqual([3, 7]);
    expect(unionSortedArrays([1, 3, 5], [2, 3, 6])).toEqual([1, 2, 3, 5, 6]);

    const idx = new InvertedIndex();
    idx.add('Dramas', 1);
    idx.add('Dramas', 3);
    idx.add('Comedies', 3);
    idx.add('Comedies', 5);
    expect(idx.intersect(['Dramas', 'Comedies'])).toEqual([3]);
    expect(idx.union(['Dramas', 'Comedies'])).toEqual([1, 3, 5]);
  });

  it('MinHeap + Jaccard Similarity produce Top-6 related shows cleanly', () => {
    const heap = new MinHeap<number>((a, b) => a - b);
    [10, 4, 15, 2, 8].forEach((v) => heap.push(v));
    expect(heap.toSortedDescendingArray()).toEqual([15, 10, 8, 4, 2]);
    expect(jaccardSimilarity(['a', 'b'], ['b', 'c'])).toBeCloseTo(1 / 3);

    const s2 = engine.getById('s2')!;
    const similar = engine.getSimilar(s2, 6);
    expect(similar).toHaveLength(6);
    expect(similar.every((s) => s.show_id !== 's2')).toBe(true);
    const direct = findSimilarShows(s2, allShows.slice(0, 200), 4);
    expect(direct.length).toBeLessThanOrEqual(4);
  });

  it('CatalogEngine handles combined filter, KMP description search, and sorting', () => {
    const res = engine.query({
      q: 'detective',
      scope: 'description',
      type: 'Movie',
      genres: ['Dramas'],
      genreMode: 'or',
      countries: [],
      ratings: [],
      director: '',
      cast: '',
      yearMin: 2010,
      yearMax: 2021,
      durationMin: 60,
      durationMax: 180,
      sortBy: 'release_year',
      sortOrder: 'desc',
    });

    expect(res.total).toBeGreaterThan(0);
    for (const item of res.items) {
      expect(item.type).toBe('Movie');
      expect(item.genres).toContain('Dramas');
      expect(item.release_year).toBeGreaterThanOrEqual(2010);
      expect(item.release_year).toBeLessThanOrEqual(2021);
      expect(item.duration_value).toBeGreaterThanOrEqual(60);
      expect(item.duration_value).toBeLessThanOrEqual(180);
      expect(res.descriptionHighlights.get(item.show_id)?.length).toBeGreaterThan(0);
    }
  });

  it('Fisher-Yates partial shuffle samples unique valid-poster shows without repeating excluded IDs', () => {
    const source = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const snapshot = source.slice();
    const picked = sampleWithoutReplacement(source, 5, { exclude: (x) => x <= 3 });

    expect(source).toEqual(snapshot); // Source never mutated
    expect(picked).toHaveLength(5);
    expect(new Set(picked).size).toBe(5);
    expect(picked.every((x) => x > 3)).toBe(true);

    const firstBatch = engine.sampleShowsWithPosters(6);
    expect(firstBatch).toHaveLength(6);
    expect(new Set(firstBatch.map((s) => s.show_id)).size).toBe(6);
    expect(firstBatch.every((s) => s.poster_path.startsWith('/'))).toBe(true);

    const excludeFirst = new Set(firstBatch.map((s) => s.show_id));
    const secondBatch = engine.sampleShowsWithPosters(6, { excludeIds: excludeFirst });
    expect(secondBatch).toHaveLength(6);
    expect(secondBatch.every((s) => !excludeFirst.has(s.show_id))).toBe(true);

    const globalDistinct = engine.sampleShowsWithPosters(3, {
      predicate: (s) => s.genres.includes('International Movies') && s.countries.length > 0,
      distinctBy: (s) => s.countries[0],
    });
    expect(globalDistinct).toHaveLength(3);
    expect(new Set(globalDistinct.map((s) => s.countries[0])).size).toBe(3);
  });

  it('CatalogEngine prioritizes title matches before actor/director/synopsis in All Fields search', () => {
    const res = engine.query({
      q: 'grass',
      scope: 'all',
      type: 'All',
      genres: [],
      genreMode: 'or',
      countries: [],
      ratings: [],
      director: '',
      cast: '',
      yearMin: 1925,
      yearMax: 2021,
      durationMin: null,
      durationMax: null,
      sortBy: 'show_id_num',
      sortOrder: 'asc',
    });

    expect(res.total).toBeGreaterThan(2);

    const titles = res.items.map((s) => s.title);
    const grassIsGreenerIdx = titles.indexOf('Grass Is Greener');
    const inTheTallGrassIdx = titles.indexOf('In the Tall Grass');
    const greenZoneIdx = titles.indexOf('Green Zone');

    expect(grassIsGreenerIdx).toBeGreaterThanOrEqual(0);
    expect(inTheTallGrassIdx).toBeGreaterThanOrEqual(0);
    expect(greenZoneIdx).toBeGreaterThanOrEqual(0);

    // Prefix title match comes first, word-boundary title match before director/cast/synopsis matches
    expect(grassIsGreenerIdx).toBeLessThan(inTheTallGrassIdx);
    expect(inTheTallGrassIdx).toBeLessThan(greenZoneIdx);

    // Every title match strictly precedes every non-title match
    let seenNonTitle = false;
    for (const item of res.items) {
      const hasTitleMatch = item.title.toLowerCase().includes('grass');
      if (!hasTitleMatch) {
        seenNonTitle = true;
      } else {
        expect(seenNonTitle).toBe(false);
      }
    }
  });
});
