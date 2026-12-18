import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface AestheticBackgroundProps {
  /**
   * "hero": Full-bleed looping stylized cloud backdrop with frame-0 poster, reduced-motion static fallback, and calibrated obsidian scrims.
   * "ambient": Low-opacity static atmospheric backdrop for inner application pages.
   */
  variant?: 'hero' | 'ambient';
  /** Looping MP4 video source for hero variant. */
  videoSrc?: string;
  /** Static poster / reduced-motion fallback image source. */
  posterSrc?: string;
  /** Optional alias for posterSrc preserved for backward compatibility. */
  imageSrc?: string;
  /** CSS object-position value for focal framing. */
  objectPosition?: string;
  /** Smoothly blends the bottom edge into var(--background) so sections connect cleanly. */
  fadeToBackground?: boolean;
  className?: string;
}

const DEFAULT_VIDEO_SRC = '/assets/bg/hero-bg.mp4';
const DEFAULT_POSTER_SRC = '/assets/bg/hero-bg.jpg';
const DEFAULT_OBJECT_POSITION = '55% 55%';

function readReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function AestheticBackground({
  variant = 'hero',
  videoSrc = DEFAULT_VIDEO_SRC,
  posterSrc,
  imageSrc,
  objectPosition = DEFAULT_OBJECT_POSITION,
  fadeToBackground = false,
  className,
}: AestheticBackgroundProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(readReducedMotion);
  const [videoFailed, setVideoFailed] = useState<boolean>(false);

  const resolvedPosterSrc = posterSrc ?? imageSrc ?? DEFAULT_POSTER_SRC;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setPrefersReducedMotion(mq.matches);
    handleChange();
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const shouldRenderVideo =
    variant === 'hero' && !prefersReducedMotion && !videoFailed && Boolean(videoSrc);

  useEffect(() => {
    if (!shouldRenderVideo) return;
    const video = videoRef.current;
    const container = containerRef.current;
    if (!video || !container) return;

    let isVisible = true;

    const syncPlayback = () => {
      if (document.hidden || !isVisible) {
        video.pause();
      } else {
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Autoplay may be deferred by browser power-saving policies; frame-0 poster remains visible.
          });
        }
      }
    };

    const handleVisibilityChange = () => syncPlayback();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          isVisible = entry.isIntersecting;
          syncPlayback();
        },
        { threshold: 0.05 },
      );
      observer.observe(container);
    }

    syncPlayback();

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      observer?.disconnect();
    };
  }, [shouldRenderVideo]);

  if (variant === 'ambient') {
    return (
      <div
        ref={containerRef}
        aria-hidden="true"
        className={cn(
          'pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none',
          className,
        )}
      >
        <img
          src={resolvedPosterSrc}
          alt=""
          decoding="async"
          loading="lazy"
          style={{ objectPosition }}
          className="h-full w-full object-cover opacity-[0.05] dark:opacity-[0.10]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/60 via-background/85 to-background dark:from-[#0B0A09]/60 dark:via-background/88 dark:to-background" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden bg-[#0B0A09] select-none',
        className,
      )}
    >
      {/* Frame-0 static poster ensures immediate paint and graceful prefers-reduced-motion fallback */}
      <img
        src={resolvedPosterSrc}
        alt=""
        decoding="async"
        fetchPriority="high"
        style={{ objectPosition }}
        className="absolute inset-0 h-full w-full object-cover"
      />

      {shouldRenderVideo ? (
        <video
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={resolvedPosterSrc}
          onError={() => setVideoFailed(true)}
          style={{ objectPosition }}
          className="absolute inset-0 h-full w-full object-cover"
        >
          <source src={videoSrc} type="video/mp4" />
        </video>
      ) : null}

      {/* Balanced obsidian vertical scrim: tames upper sun highlights while letting stylized rolling clouds breathe */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0B0A09]/76 via-[#0B0A09]/54 to-[#0B0A09]/88" />

      {/* Centered dark radial vignette protecting hero display headline, subhead, and primary CTAs */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 66% 48% at 50% 28%, rgba(11, 10, 9, 0.52) 0%, rgba(11, 10, 9, 0.16) 58%, rgba(11, 10, 9, 0.44) 100%)',
        }}
      />

      {/* Optional seamless bottom transition into page background */}
      {fadeToBackground ? (
        <div
          className="absolute inset-x-0 bottom-0 h-28 sm:h-36"
          style={{
            background: 'linear-gradient(to bottom, transparent 0%, var(--background) 100%)',
          }}
        />
      ) : null}
    </div>
  );
}
