import type { Show } from '../types/show';
import { MinHeap } from './structures';

export interface ScoredShow {
  show: Show;
  score: number;
}

/**
 * Compute Jaccard Similarity |A ∩ B| / |A ∪ B| between two string arrays.
 */
export function jaccardSimilarity(a: readonly string[], b: readonly string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  let intersection = 0;
  for (let i = 0; i < b.length; i++) {
    if (setA.has(b[i])) intersection++;
  }
  if (intersection === 0) return 0;
  const union = setA.size + b.length - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Find Top-K most similar titles using weighted Jaccard Similarity across
 * genres (0.45), cast (0.20), directors (0.15), countries (0.10), type match (0.06),
 * and release year proximity (0.04), extracted in O(n log K) via Binary Min-Heap.
 */
export function findSimilarShows(
  target: Show,
  candidates: readonly Show[],
  k = 6,
): ScoredShow[] {
  if (k <= 0 || candidates.length === 0) return [];

  const heap = new MinHeap<ScoredShow>((a, b) => a.score - b.score);

  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    if (candidate.show_id === target.show_id) continue;

    const genreScore = jaccardSimilarity(target.genres, candidate.genres);
    const actorScore = jaccardSimilarity(target.actors, candidate.actors);
    const directorScore = jaccardSimilarity(target.directors, candidate.directors);
    const countryScore = jaccardSimilarity(target.countries, candidate.countries);
    const typeBonus = target.type === candidate.type ? 1 : 0;
    const yearDelta = Math.abs(target.release_year - candidate.release_year);
    const yearBonus = yearDelta <= 3 ? 1 : yearDelta <= 10 ? 0.5 : 0;
    // Slight tie-breaker preference for titles with valid poster artwork
    const posterTinyTieBreak = candidate.poster_path ? 0.005 : 0;

    const score =
      genreScore * 0.45 +
      actorScore * 0.2 +
      directorScore * 0.15 +
      countryScore * 0.1 +
      typeBonus * 0.06 +
      yearBonus * 0.04 +
      posterTinyTieBreak;

    if (score <= 0.05) continue;

    if (heap.size < k) {
      heap.push({ show: candidate, score });
    } else if (score > (heap.peek()?.score ?? 0)) {
      heap.pop();
      heap.push({ show: candidate, score });
    }
  }

  return heap.toSortedDescendingArray();
}
