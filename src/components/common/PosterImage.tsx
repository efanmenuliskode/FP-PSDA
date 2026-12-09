import React, { useEffect, useRef, useState } from 'react';
import { getPosterSrcSet, getPosterUrl, type TmdbPosterSize } from '../../utils/poster';

interface PosterImageProps {
  posterPath: string | null | undefined;
  title: string;
  showId: string;
  showIdNum?: number;
  type?: string;
  releaseYear?: number;
  size?: TmdbPosterSize;
  retinaSize?: TmdbPosterSize;
  eager?: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * Swiss-Editorial Typographic Fallback Poster inspired by referen2.jpg.
 * Deterministic geometric pattern seeded by showIdNum ensures the 294 titles
 * without TMDB artwork (and any network errors) still look intentional and cohesive.
 */
const EditorialFallbackPoster: React.FC<{
  title: string;
  showId: string;
  seed: number;
  type?: string;
  releaseYear?: number;
  compact?: boolean;
}> = ({ title, showId, seed, type, releaseYear, compact }) => {
  const variant = seed % 3;
  const isCrimsonBg = variant === 1;

  if (compact) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center p-1 text-center select-none ${
          isCrimsonBg ? 'bg-[#DF2531] text-black' : 'bg-[#0F0F0F] text-white border border-[#DF2531]/45'
        }`}
      >
        <span className="font-display text-xs leading-none tracking-tight">
          {title.slice(0, 2).toUpperCase()}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden p-4 select-none ${
        isCrimsonBg
          ? 'bg-[#DF2531] text-black'
          : 'bg-[#080808] text-white border border-[#DF2531]/40'
      }`}
    >
      {/* Deterministic Swiss geometric motif echoing referen2.jpg */}
      <svg
        viewBox="0 0 200 300"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
        aria-hidden="true"
      >
        {variant === 0 && (
          <>
            <path
              d="M 20 90 A 80 80 0 0 0 180 90"
              fill="none"
              stroke="#DF2531"
              strokeWidth="28"
              strokeLinecap="butt"
              opacity="0.75"
            />
            <circle cx="145" cy="70" r="22" fill="#DF2531" opacity="0.85" />
          </>
        )}
        {variant === 1 && (
          <>
            <path
              d="M 180 40 L 180 210 L 60 210"
              fill="none"
              stroke="#000000"
              strokeWidth="26"
              opacity="0.22"
            />
            <circle cx="62" cy="110" r="38" fill="#000000" opacity="0.22" />
          </>
        )}
        {variant === 2 && (
          <>
            <path d="M 30 30 L 30 175 A 60 60 0 0 0 150 175" fill="none" stroke="#DF2531" strokeWidth="18" opacity="0.6" />
            <path d="M 62 30 L 62 175 A 28 28 0 0 0 118 175" fill="none" stroke="#DF2531" strokeWidth="18" opacity="0.38" />
          </>
        )}
      </svg>

      {/* Top row: ID & Year */}
      <div className="relative z-10 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest">
        <span className="font-mono opacity-80">{showId.toUpperCase()}</span>
        {releaseYear ? <span className="tabular-nums opacity-85">{releaseYear}</span> : null}
      </div>

      {/* Bottom row: Bold Swiss Title */}
      <div className="relative z-10 mt-auto">
        {type && (
          <span
            className={`mb-2 inline-block px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-widest ${
              isCrimsonBg ? 'bg-black text-white' : 'bg-[#DF2531] text-white'
            }`}
          >
            {type}
          </span>
        )}
        <p className="font-display text-xl sm:text-2xl uppercase leading-[0.98] tracking-tight line-clamp-4">
          {title}
        </p>
      </div>
    </div>
  );
};

export const PosterImage: React.FC<PosterImageProps> = ({
  posterPath,
  title,
  showId,
  showIdNum = 1,
  type,
  releaseYear,
  size = 'w342',
  retinaSize,
  eager = false,
  compact = false,
  className = '',
}) => {
  const [errored, setErrored] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  const src = getPosterUrl(posterPath, size);
  const srcSet = retinaSize ? getPosterSrcSet(posterPath, size, retinaSize) : undefined;

  useEffect(() => {
    setErrored(false);
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  if (!src || errored) {
    return (
      <div className={`relative aspect-[2/3] w-full overflow-hidden ${className}`}>
        <EditorialFallbackPoster
          title={title}
          showId={showId}
          seed={showIdNum}
          type={type}
          releaseYear={releaseYear}
          compact={compact}
        />
      </div>
    );
  }

  return (
    <div className={`relative aspect-[2/3] w-full overflow-hidden bg-[#0D0D0D] ${className}`}>
      {!loaded && <div className="poster-skeleton absolute inset-0" aria-hidden="true" />}
      <img
        ref={imgRef}
        src={src}
        srcSet={srcSet}
        alt={`${title} poster`}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setErrored(true)}
        className={`h-full w-full object-cover transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
