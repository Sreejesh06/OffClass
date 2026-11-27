import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { usePrefersReducedMotion } from './useLandingLenis';

export type LineMaskTag = 'h1' | 'h2' | 'h3' | 'p' | 'div';

export interface LineMaskRevealProps {
  /** Ordered editorial lines to reveal through individual clip masks */
  readonly lines: readonly ReactNode[];
  /** Semantic HTML tag for the heading or copy block */
  readonly as?: LineMaskTag;
  /** Additional class names on the outer heading/container element */
  readonly className?: string;
  /** Additional class names on each outer line clip wrapper */
  readonly lineWrapperClassName?: string;
  /** Additional class names on each inner animated span */
  readonly lineClassName?: string;
  /** Initial delay in ms before the first line reveals */
  readonly baseDelayMs?: number;
  /** Stagger step in ms between consecutive lines (`70ms` signature rhythm) */
  readonly staggerMs?: number;
  /**
   * Bottom optical clearance inside each line mask:
   * - `'default'` (`pb-[0.08em] -mb-[0.08em]`) preserves `Crimson Pro` descenders (`g`, `y`, `p`, `q`)
   * - `'annotated'` (`pb-[0.38em] -mb-[0.34em]`) also preserves `<AnnotatedText>` wavy/underline strokes
   */
  readonly maskAllowance?: 'default' | 'annotated';
}

/**
 * `lenis.dev` Signature Line-Mask Heading / Text Reveal.
 * Animates strictly GPU-composited `transform: translate3d(...)` and `opacity`
 * directly on each inner line span when `IntersectionObserver` sets `data-visible="true"`.
 */
export function LineMaskReveal({
  lines,
  as: Tag = 'h2',
  className,
  lineWrapperClassName,
  lineClassName,
  baseDelayMs = 0,
  staggerMs = 70,
  maskAllowance = 'default',
}: LineMaskRevealProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const containerRef = useRef<HTMLElement | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(() => {
    if (prefersReducedMotion) return true;
    if (typeof window !== 'undefined' && typeof IntersectionObserver === 'undefined') {
      return true;
    }
    return false;
  });

  useEffect(() => {
    if (prefersReducedMotion || isVisible) return;

    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.18 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [prefersReducedMotion, isVisible]);

  const revealed = prefersReducedMotion || isVisible;

  const maskPadClass =
    maskAllowance === 'annotated'
      ? 'pb-[0.38em] -mb-[0.34em]'
      : 'pb-[0.08em] -mb-[0.08em]';

  const hiddenTransformClass =
    maskAllowance === 'annotated'
      ? '[transform:translate3d(0,115%,0)] opacity-0'
      : '[transform:translate3d(0,105%,0)] opacity-0';

  return (
    <Tag
      ref={(el: HTMLElement | null) => {
        containerRef.current = el;
      }}
      data-slot="line-mask-reveal"
      data-visible={revealed ? 'true' : 'false'}
      className={className}
    >
      {lines.map((line, index) => (
        <span
          key={index}
          className={cn('block overflow-hidden', maskPadClass, lineWrapperClassName)}
        >
          <span
            data-visible={revealed ? 'true' : 'false'}
            style={
              prefersReducedMotion
                ? undefined
                : { transitionDelay: `${baseDelayMs + index * staggerMs}ms` }
            }
            className={cn(
              'inline-block will-change-transform transition-[transform,opacity] duration-[650ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
              revealed
                ? '[transform:translate3d(0,0,0)] opacity-100'
                : hiddenTransformClass,
              lineClassName,
            )}
          >
            {line}
          </span>
        </span>
      ))}
    </Tag>
  );
}
