export interface SampleOptions<T> {
  /** Predicate returning true for items that should be excluded from the sample */
  exclude?: (item: T) => boolean;
  /** Optional key extractor to prefer items with distinct values (e.g. distinct countries) */
  distinctBy?: (item: T) => string;
  /** Optional RNG returning values in [0, 1); defaults to Math.random */
  rng?: () => number;
}

/**
 * Uniform Random Sampling Without Replacement via Fisher-Yates (Knuth) Partial Shuffle.
 *
 * Uses a sparse swap table (Map<index, value>) so sampling k items from n candidates
 * takes O(k) time and O(k) auxiliary space without mutating or cloning the source array.
 * When `exclude` is supplied, non-excluded candidates are collected in O(n).
 * When `distinctBy` is supplied, the partial shuffle prefers items with unseen keys
 * and falls back to deferred non-distinct items only if fewer than k distinct keys exist.
 *
 * Time Complexity:  O(k) without filters; O(n + k) with exclude predicate
 * Space Complexity: O(k) auxiliary swap map (plus O(n) filtered pool if exclude is set)
 */
export function sampleWithoutReplacement<T>(
  items: readonly T[],
  count: number,
  options: SampleOptions<T> = {},
): T[] {
  if (count <= 0 || items.length === 0) return [];

  const { exclude, distinctBy, rng = Math.random } = options;

  let pool: readonly T[] = items;
  if (exclude) {
    const filtered: T[] = [];
    for (let i = 0; i < items.length; i++) {
      if (!exclude(items[i])) {
        filtered.push(items[i]);
      }
    }
    pool = filtered;
  }

  const n = pool.length;
  if (n === 0) return [];

  const target = Math.min(count, n);
  const swaps = new Map<number, T>();
  const result: T[] = [];
  const seenKeys = distinctBy ? new Set<string>() : null;
  const deferred: T[] = [];

  for (let i = 0; i < n && result.length < target; i++) {
    const raw = rng();
    const unit = raw >= 1 ? 0.999999999999 : raw < 0 ? 0 : raw;
    const j = i + Math.floor(unit * (n - i));

    const valI = swaps.has(i) ? swaps.get(i)! : pool[i];
    const valJ = swaps.has(j) ? swaps.get(j)! : pool[j];

    if (j !== i) {
      swaps.set(j, valI);
    }

    if (distinctBy && seenKeys) {
      const key = distinctBy(valJ);
      if (key && !seenKeys.has(key)) {
        seenKeys.add(key);
        result.push(valJ);
      } else {
        deferred.push(valJ);
      }
    } else {
      result.push(valJ);
    }
  }

  // If fewer than target distinct keys exist in the entire pool, top up from shuffled leftovers
  for (let i = 0; i < deferred.length && result.length < target; i++) {
    result.push(deferred[i]);
  }

  return result;
}
