import type { Show, SortField, SortOrder } from '../types/show';

export type Comparator<T> = (a: T, b: T) => number;

/**
 * Top-down Stable Merge Sort with a single pre-allocated scratch buffer.
 * Time Complexity:  O(n log n) — Best, Average, Worst
 * Space Complexity: O(n)
 * Stability:        Stable (preserves relative order of equal keys)
 */
export function mergeSort<T>(items: readonly T[], compare: Comparator<T>): T[] {
  const n = items.length;
  if (n <= 1) return items.slice();

  const result = items.slice();
  const buffer = new Array<T>(n);

  function sortRange(left: number, right: number): void {
    if (right - left <= 1) return;
    const mid = (left + right) >>> 1;
    sortRange(left, mid);
    sortRange(mid, right);
    merge(left, mid, right);
  }

  function merge(left: number, mid: number, right: number): void {
    // Fast path: already sorted across boundary
    if (compare(result[mid - 1], result[mid]) <= 0) return;

    let i = left;
    let j = mid;
    let k = left;

    while (i < mid && j < right) {
      if (compare(result[i], result[j]) <= 0) {
        buffer[k++] = result[i++];
      } else {
        buffer[k++] = result[j++];
      }
    }

    while (i < mid) buffer[k++] = result[i++];
    while (j < right) buffer[k++] = result[j++];

    for (let p = left; p < right; p++) {
      result[p] = buffer[p];
    }
  }

  sortRange(0, n);
  return result;
}

/**
 * 3-Way Quick Sort (Dutch National Flag partitioning) with Median-of-Three pivot
 * and explicit tail-recursion elimination to guarantee O(log n) stack depth.
 * Handles duplicate keys (e.g., release_year, duration_value) efficiently without O(n^2) degradation.
 *
 * Time Complexity:  O(n log n) average, O(n) on all-equal keys, O(n^2) theoretical worst
 * Space Complexity: O(log n) auxiliary stack (plus output copy to avoid mutating input)
 * Stability:        Not stable
 */
export function quickSort<T>(items: readonly T[], compare: Comparator<T>): T[] {
  const n = items.length;
  if (n <= 1) return items.slice();

  const arr = items.slice();

  function swap(i: number, j: number): void {
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }

  function medianOfThreeIndex(low: number, high: number): number {
    const mid = (low + high) >>> 1;
    if (compare(arr[mid], arr[low]) < 0) swap(low, mid);
    if (compare(arr[high], arr[low]) < 0) swap(low, high);
    if (compare(arr[high], arr[mid]) < 0) swap(mid, high);
    return mid;
  }

  const stack: [number, number][] = [[0, n - 1]];

  while (stack.length > 0) {
    let [low, high] = stack.pop()!;

    while (low < high) {
      // Insertion sort cutoff for very small partitions
      if (high - low <= 12) {
        for (let i = low + 1; i <= high; i++) {
          const current = arr[i];
          let j = i - 1;
          while (j >= low && compare(arr[j], current) > 0) {
            arr[j + 1] = arr[j];
            j--;
          }
          arr[j + 1] = current;
        }
        break;
      }

      const pivotIdx = medianOfThreeIndex(low, high);
      const pivot = arr[pivotIdx];
      swap(low, pivotIdx);

      // 3-way partition: [low..lt-1] < pivot, [lt..gt] == pivot, [gt+1..high] > pivot
      let lt = low;
      let i = low + 1;
      let gt = high;

      while (i <= gt) {
        const cmp = compare(arr[i], pivot);
        if (cmp < 0) {
          swap(lt++, i++);
        } else if (cmp > 0) {
          swap(i, gt--);
        } else {
          i++;
        }
      }

      // Push larger partition to stack, loop on smaller partition -> O(log n) stack guaranteed
      const leftSize = lt - 1 - low;
      const rightSize = high - (gt + 1);
      if (leftSize > rightSize) {
        if (low < lt - 1) stack.push([low, lt - 1]);
        low = gt + 1;
      } else {
        if (gt + 1 < high) stack.push([gt + 1, high]);
        high = lt - 1;
      }
    }
  }

  return arr;
}

/**
 * Stable Non-Comparison Counting Sort for bounded integer keys (e.g., release_year, show_id_num).
 * Time Complexity:  O(n + k), where k = maxKey - minKey + 1
 * Space Complexity: O(n + k)
 * Stability:        Stable
 */
export function countingSort<T>(
  items: readonly T[],
  keySelector: (item: T) => number,
  order: SortOrder = 'asc',
): T[] {
  const n = items.length;
  if (n <= 1) return items.slice();

  let minKey = Infinity;
  let maxKey = -Infinity;
  for (let i = 0; i < n; i++) {
    const key = keySelector(items[i]);
    if (key < minKey) minKey = key;
    if (key > maxKey) maxKey = key;
  }

  const range = maxKey - minKey + 1;
  const counts = new Int32Array(range);

  for (let i = 0; i < n; i++) {
    counts[keySelector(items[i]) - minKey]++;
  }

  if (order === 'asc') {
    for (let i = 1; i < range; i++) {
      counts[i] += counts[i - 1];
    }
  } else {
    for (let i = range - 2; i >= 0; i--) {
      counts[i] += counts[i + 1];
    }
  }

  const output = new Array<T>(n);
  // Traverse right-to-left to maintain stability
  for (let i = n - 1; i >= 0; i--) {
    const bucket = keySelector(items[i]) - minKey;
    const pos = --counts[bucket];
    output[pos] = items[i];
  }

  return output;
}

/**
 * Create a deterministic comparator for Netflix catalog sorting.
 * Includes a Composite Unit Guard for duration_value so 'min' (Movie) and
 * 'Season' (TV Show) are never interleaved erroneously when both types are visible.
 */
export function createShowComparator(field: SortField, order: SortOrder): Comparator<Show> {
  const dir = order === 'asc' ? 1 : -1;

  return (a: Show, b: Show): number => {
    let diff = 0;

    switch (field) {
      case 'show_id_num':
        diff = a.show_id_num - b.show_id_num;
        break;
      case 'title':
        diff = a.title.toLowerCase().localeCompare(b.title.toLowerCase());
        break;
      case 'release_year':
        diff = a.release_year - b.release_year;
        break;
      case 'date_added':
        diff = a.date_added < b.date_added ? -1 : a.date_added > b.date_added ? 1 : 0;
        break;
      case 'duration_value': {
        // Composite guard: keep Movies ('min') and TV Shows ('Season') grouped coherently
        if (a.duration_unit !== b.duration_unit) {
          return a.duration_unit === 'min' ? -1 : 1;
        }
        diff = a.duration_value - b.duration_value;
        break;
      }
    }

    if (diff !== 0) return diff * dir;
    // Deterministic secondary tie-breaker
    return a.show_id_num - b.show_id_num;
  };
}
