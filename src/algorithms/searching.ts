import type { SearchMatchSpan } from '../types/show';

/**
 * Exact Binary Search on a sorted array.
 * Time Complexity:  O(log n)
 * Space Complexity: O(1)
 *
 * @param compareKey returns < 0 if item < target, 0 if equal, > 0 if item > target
 */
export function binarySearchExact<T, K>(
  sortedItems: readonly T[],
  target: K,
  compareKey: (item: T, target: K) => number,
): number {
  let low = 0;
  let high = sortedItems.length - 1;

  while (low <= high) {
    const mid = (low + high) >>> 1;
    const cmp = compareKey(sortedItems[mid], target);
    if (cmp === 0) return mid;
    if (cmp < 0) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return -1;
}

/**
 * Binary Search Lower Bound: first index where item >= target.
 * Time Complexity: O(log n)
 */
export function binarySearchLowerBound<T, K>(
  sortedItems: readonly T[],
  target: K,
  compareKey: (item: T, target: K) => number,
): number {
  let low = 0;
  let high = sortedItems.length;

  while (low < high) {
    const mid = (low + high) >>> 1;
    if (compareKey(sortedItems[mid], target) < 0) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  return low;
}

/**
 * Binary Search Upper Bound: first index where item > target.
 * Time Complexity: O(log n)
 */
export function binarySearchUpperBound<T, K>(
  sortedItems: readonly T[],
  target: K,
  compareKey: (item: T, target: K) => number,
): number {
  let low = 0;
  let high = sortedItems.length;

  while (low < high) {
    const mid = (low + high) >>> 1;
    if (compareKey(sortedItems[mid], target) <= 0) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  return low;
}

/**
 * Extract all elements in inclusive key range [minKey, maxKey] from a sorted array.
 * Time Complexity: O(log n + m), where m is the number of matched elements.
 */
export function binarySearchRange<T, K>(
  sortedItems: readonly T[],
  minKey: K,
  maxKey: K,
  compareKey: (item: T, target: K) => number,
): T[] {
  if (sortedItems.length === 0) return [];
  const start = binarySearchLowerBound(sortedItems, minKey, compareKey);
  const end = binarySearchUpperBound(sortedItems, maxKey, compareKey);
  if (start >= end) return [];
  return sortedItems.slice(start, end);
}

/**
 * Build the Longest Proper Prefix-Suffix (LPS) failure table for KMP string matching.
 * Time Complexity:  O(M), where M = pattern.length
 * Space Complexity: O(M)
 */
export function buildKmpLps(pattern: string): Int32Array {
  const m = pattern.length;
  const lps = new Int32Array(m);
  let len = 0;
  let i = 1;

  while (i < m) {
    if (pattern[i] === pattern[len]) {
      len++;
      lps[i] = len;
      i++;
    } else if (len !== 0) {
      len = lps[len - 1];
    } else {
      lps[i] = 0;
      i++;
    }
  }
  return lps;
}

/**
 * Knuth-Morris-Pratt (KMP) Substring Search returning all match spans { start, end }.
 * Used for searching 8,793 synopsis descriptions and highlighting matched keywords.
 *
 * Time Complexity:  O(N + M)
 * Space Complexity: O(M)
 */
export function kmpSearchAll(
  text: string,
  pattern: string,
  caseInsensitive = true,
  precomputedLps?: Int32Array,
): SearchMatchSpan[] {
  if (!pattern || !text || pattern.length > text.length) return [];

  const hay = caseInsensitive ? text.toLowerCase() : text;
  const needle = caseInsensitive ? pattern.toLowerCase() : pattern;
  const lps = precomputedLps ?? buildKmpLps(needle);

  const spans: SearchMatchSpan[] = [];
  let i = 0;
  let j = 0;

  while (i < hay.length) {
    if (hay[i] === needle[j]) {
      i++;
      j++;
      if (j === needle.length) {
        spans.push({ start: i - j, end: i });
        j = lps[j - 1];
      }
    } else if (j !== 0) {
      j = lps[j - 1];
    } else {
      i++;
    }
  }

  return spans;
}

/**
 * Early-exit KMP substring containment check.
 * Time Complexity: O(N + M)
 */
export function kmpContains(
  text: string,
  pattern: string,
  caseInsensitive = true,
  precomputedLps?: Int32Array,
): boolean {
  if (!pattern) return true;
  if (!text || pattern.length > text.length) return false;

  const hay = caseInsensitive ? text.toLowerCase() : text;
  const needle = caseInsensitive ? pattern.toLowerCase() : pattern;
  const lps = precomputedLps ?? buildKmpLps(needle);

  let i = 0;
  let j = 0;

  while (i < hay.length) {
    if (hay[i] === needle[j]) {
      i++;
      j++;
      if (j === needle.length) return true;
    } else if (j !== 0) {
      j = lps[j - 1];
    } else {
      i++;
    }
  }
  return false;
}

/**
 * Linear Search returning all matching elements.
 * Time Complexity:  O(n)
 * Space Complexity: O(m) for matched output
 */
export function linearSearchAll<T>(
  items: readonly T[],
  predicate: (item: T) => boolean,
): T[] {
  const results: T[] = [];
  for (let i = 0; i < items.length; i++) {
    if (predicate(items[i])) {
      results.push(items[i]);
    }
  }
  return results;
}
