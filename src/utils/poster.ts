export type TmdbPosterSize = 'w92' | 'w154' | 'w185' | 'w342' | 'w500' | 'w780' | 'original';

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

/**
 * Build a TMDB Image CDN URL for a specific resolution from the compact poster_path.
 * Returns null if the show has no poster_path.
 */
export function getPosterUrl(
  posterPath: string | null | undefined,
  size: TmdbPosterSize = 'w342',
): string | null {
  if (!posterPath) return null;
  const trimmed = posterPath.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed.replace(/\/t\/p\/[^/]+\//, `/t/p/${size}/`);
  }
  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${TMDB_IMAGE_BASE}/${size}${normalized}`;
}

/**
 * Build responsive srcSet for crisp rendering on 1x and 2x displays.
 */
export function getPosterSrcSet(
  posterPath: string | null | undefined,
  small: TmdbPosterSize = 'w342',
  large: TmdbPosterSize = 'w500',
): string | undefined {
  const s1 = getPosterUrl(posterPath, small);
  const s2 = getPosterUrl(posterPath, large);
  if (!s1 || !s2) return undefined;
  return `${s1} 1x, ${s2} 2x`;
}
