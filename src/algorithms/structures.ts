/**
 * Custom Data Structures implemented from scratch for FP-PSDA:
 * 1. HashTable (Separate Chaining + FNV-1a 32-bit hashing + Dynamic Resizing) — O(1) avg
 * 2. Trie (Prefix Tree for instant title autocomplete) — O(L + k)
 * 3. InvertedIndex (with sorted ID arrays + two-pointer Union / Intersection)
 * 4. MinHeap (Binary Min-Heap for Top-K similarity extraction) — O(log K)
 */

// ---------------------------------------------------------------------------
// 1. Custom Hash Table (Separate Chaining)
// ---------------------------------------------------------------------------

interface HashEntry<V> {
  key: string;
  value: V;
}

export class HashTable<V> {
  private buckets: HashEntry<V>[][];
  private count = 0;
  private capacity: number;

  constructor(initialCapacity = 1024) {
    this.capacity = Math.max(16, initialCapacity);
    this.buckets = Array.from({ length: this.capacity }, () => []);
  }

  /** FNV-1a 32-bit string hash */
  private hash(key: string): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < key.length; i++) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0) % this.capacity;
  }

  private resize(newCapacity: number): void {
    const oldBuckets = this.buckets;
    this.capacity = newCapacity;
    this.buckets = Array.from({ length: newCapacity }, () => []);
    this.count = 0;

    for (let i = 0; i < oldBuckets.length; i++) {
      const chain = oldBuckets[i];
      for (let j = 0; j < chain.length; j++) {
        this.set(chain[j].key, chain[j].value);
      }
    }
  }

  set(key: string, value: V): void {
    if ((this.count + 1) / this.capacity > 0.75) {
      this.resize(this.capacity * 2);
    }
    const idx = this.hash(key);
    const chain = this.buckets[idx];
    for (let i = 0; i < chain.length; i++) {
      if (chain[i].key === key) {
        chain[i].value = value;
        return;
      }
    }
    chain.push({ key, value });
    this.count++;
  }

  get(key: string): V | undefined {
    const idx = this.hash(key);
    const chain = this.buckets[idx];
    for (let i = 0; i < chain.length; i++) {
      if (chain[i].key === key) return chain[i].value;
    }
    return undefined;
  }

  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  delete(key: string): boolean {
    const idx = this.hash(key);
    const chain = this.buckets[idx];
    for (let i = 0; i < chain.length; i++) {
      if (chain[i].key === key) {
        chain.splice(i, 1);
        this.count--;
        return true;
      }
    }
    return false;
  }

  get size(): number {
    return this.count;
  }
}

// ---------------------------------------------------------------------------
// 2. Trie (Prefix Tree) for Real-Time Title Autocomplete
// ---------------------------------------------------------------------------

interface TrieNode<T> {
  children: Map<string, TrieNode<T>>;
  /** Exact-prefix matches (full key starts at root) */
  primaryItems: T[];
  /** Secondary token matches (word inside title) */
  tokenItems: T[];
}

function createTrieNode<T>(): TrieNode<T> {
  return {
    children: new Map(),
    primaryItems: [],
    tokenItems: [],
  };
}

export class Trie<T> {
  private root: TrieNode<T> = createTrieNode<T>();
  private idExtractor: (item: T) => string;

  constructor(idExtractor: (item: T) => string) {
    this.idExtractor = idExtractor;
  }

  private insertPath(text: string, item: T, isPrimary: boolean): void {
    let node = this.root;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      let next = node.children.get(ch);
      if (!next) {
        next = createTrieNode<T>();
        node.children.set(ch, next);
      }
      node = next;
    }
    if (isPrimary) {
      node.primaryItems.push(item);
    } else {
      node.tokenItems.push(item);
    }
  }

  /**
   * Insert full normalized title as primary path, plus secondary words
   * so typing "things" also surfaces "Stranger Things" after exact-start matches.
   */
  insert(title: string, item: T): void {
    const normalized = title.trim().toLowerCase();
    if (!normalized) return;

    this.insertPath(normalized, item, true);

    const words = normalized.split(/[\s:,\-–—/()]+/);
    for (let i = 1; i < words.length; i++) {
      const word = words[i];
      if (word.length >= 2) {
        this.insertPath(word, item, false);
      }
    }
  }

  /**
   * Prefix lookup returning up to `limit` deduplicated items in O(L + k).
   * Exact title-start matches are ranked ahead of mid-title word matches.
   */
  searchPrefix(prefix: string, limit = 8): T[] {
    const normalized = prefix.trim().toLowerCase();
    if (!normalized) return [];

    let node: TrieNode<T> | undefined = this.root;
    for (let i = 0; i < normalized.length; i++) {
      node = node.children.get(normalized[i]);
      if (!node) return [];
    }

    const primaryResults: T[] = [];
    const tokenResults: T[] = [];
    const seen = new Set<string>();

    // Iterative BFS so shorter/closer prefix completions appear first
    const queue: TrieNode<T>[] = [node];
    let qHead = 0;

    while (qHead < queue.length && primaryResults.length < limit) {
      const current = queue[qHead++];

      for (let i = 0; i < current.primaryItems.length; i++) {
        const item = current.primaryItems[i];
        const id = this.idExtractor(item);
        if (!seen.has(id)) {
          seen.add(id);
          primaryResults.push(item);
          if (primaryResults.length >= limit) break;
        }
      }

      if (tokenResults.length < limit) {
        for (let i = 0; i < current.tokenItems.length; i++) {
          const item = current.tokenItems[i];
          const id = this.idExtractor(item);
          if (!seen.has(id)) {
            tokenResults.push(item);
          }
        }
      }

      for (const child of current.children.values()) {
        queue.push(child);
      }
    }

    if (primaryResults.length >= limit) {
      return primaryResults.slice(0, limit);
    }

    const combined = primaryResults.slice();
    for (let i = 0; i < tokenResults.length && combined.length < limit; i++) {
      const id = this.idExtractor(tokenResults[i]);
      if (!seen.has(id)) {
        seen.add(id);
        combined.push(tokenResults[i]);
      }
    }
    return combined;
  }
}

// ---------------------------------------------------------------------------
// 3. Inverted Index with Two-Pointer Sorted Array Union & Intersection
// ---------------------------------------------------------------------------

/** Two-pointer intersection of two strictly ascending integer arrays: O(|A| + |B|) */
export function intersectSortedArrays(a: readonly number[], b: readonly number[]): number[] {
  const result: number[] = [];
  let i = 0;
  let j = 0;

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      result.push(a[i]);
      i++;
      j++;
    } else if (a[i] < b[j]) {
      i++;
    } else {
      j++;
    }
  }
  return result;
}

/** Two-pointer union of two strictly ascending integer arrays: O(|A| + |B|) */
export function unionSortedArrays(a: readonly number[], b: readonly number[]): number[] {
  const result: number[] = [];
  let i = 0;
  let j = 0;

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      result.push(a[i]);
      i++;
      j++;
    } else if (a[i] < b[j]) {
      result.push(a[i]);
      i++;
    } else {
      result.push(b[j]);
      j++;
    }
  }
  while (i < a.length) result.push(a[i++]);
  while (j < b.length) result.push(b[j++]);
  return result;
}

export class InvertedIndex {
  private postings = new Map<string, number[]>();

  /**
   * Add a document ID (assumed inserted in ascending show_id_num order).
   * Preserves ascending deduplicated posting lists for O(|A|+|B|) set operations.
   */
  add(term: string, docId: number): void {
    const key = term.trim().toLowerCase();
    if (!key) return;
    let list = this.postings.get(key);
    if (!list) {
      list = [docId];
      this.postings.set(key, list);
      return;
    }
    const last = list[list.length - 1];
    if (last === docId) return;
    if (docId > last) {
      list.push(docId);
    } else {
      // Binary-insert if ever added out-of-order
      let low = 0;
      let high = list.length;
      while (low < high) {
        const mid = (low + high) >>> 1;
        if (list[mid] < docId) low = mid + 1;
        else high = mid;
      }
      if (list[low] !== docId) list.splice(low, 0, docId);
    }
  }

  get(term: string): readonly number[] {
    return this.postings.get(term.trim().toLowerCase()) ?? [];
  }

  /** OR query across multiple terms */
  union(terms: readonly string[]): number[] {
    if (terms.length === 0) return [];
    let acc: number[] = Array.from(this.get(terms[0]));
    for (let i = 1; i < terms.length; i++) {
      acc = unionSortedArrays(acc, this.get(terms[i]));
    }
    return acc;
  }

  /** AND query across multiple terms (processes smallest posting list first) */
  intersect(terms: readonly string[]): number[] {
    if (terms.length === 0) return [];
    const lists = terms.map((t) => this.get(t));
    // Selection-order by smallest posting list length to short-circuit quickly
    lists.sort((a, b) => a.length - b.length);
    if (lists[0].length === 0) return [];

    let acc: number[] = Array.from(lists[0]);
    for (let i = 1; i < lists.length; i++) {
      acc = intersectSortedArrays(acc, lists[i]);
      if (acc.length === 0) return [];
    }
    return acc;
  }

  /** Substring search across indexed entity names (e.g. searching partial director/actor name) */
  searchTermSubstring(query: string): number[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    let acc: number[] = [];
    for (const [term, ids] of this.postings.entries()) {
      if (term.includes(q)) {
        acc = acc.length === 0 ? ids.slice() : unionSortedArrays(acc, ids);
      }
    }
    return acc;
  }
}

// ---------------------------------------------------------------------------
// 4. Binary Min-Heap for Top-K Extraction — O(n log K)
// ---------------------------------------------------------------------------

export class MinHeap<T> {
  private data: T[] = [];
  private compare: (a: T, b: T) => number;

  constructor(compare: (a: T, b: T) => number) {
    this.compare = compare;
  }

  get size(): number {
    return this.data.length;
  }

  peek(): T | undefined {
    return this.data[0];
  }

  push(item: T): void {
    this.data.push(item);
    this.siftUp(this.data.length - 1);
  }

  pop(): T | undefined {
    if (this.data.length === 0) return undefined;
    const top = this.data[0];
    const last = this.data.pop()!;
    if (this.data.length > 0) {
      this.data[0] = last;
      this.siftDown(0);
    }
    return top;
  }

  /** Extract elements in descending order (largest first) */
  toSortedDescendingArray(): T[] {
    const copy = new MinHeap<T>(this.compare);
    copy.data = this.data.slice();
    const asc: T[] = [];
    while (copy.size > 0) {
      asc.push(copy.pop()!);
    }
    return asc.reverse();
  }

  private siftUp(index: number): void {
    let idx = index;
    while (idx > 0) {
      const parent = (idx - 1) >>> 1;
      if (this.compare(this.data[idx], this.data[parent]) < 0) {
        const tmp = this.data[idx];
        this.data[idx] = this.data[parent];
        this.data[parent] = tmp;
        idx = parent;
      } else {
        break;
      }
    }
  }

  private siftDown(index: number): void {
    let idx = index;
    const len = this.data.length;

    while (true) {
      const left = idx * 2 + 1;
      const right = left + 1;
      let smallest = idx;

      if (left < len && this.compare(this.data[left], this.data[smallest]) < 0) {
        smallest = left;
      }
      if (right < len && this.compare(this.data[right], this.data[smallest]) < 0) {
        smallest = right;
      }
      if (smallest === idx) break;

      const tmp = this.data[idx];
      this.data[idx] = this.data[smallest];
      this.data[smallest] = tmp;
      idx = smallest;
    }
  }
}
