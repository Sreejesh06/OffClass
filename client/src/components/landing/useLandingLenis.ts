import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  type MutableRefObject,
  type RefObject,
} from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export interface LandingLenisContextValue {
  readonly lenisRef: MutableRefObject<Lenis | null>;
  readonly velocityRef: MutableRefObject<number>;
  readonly prefersReducedMotion: boolean;
}

const defaultLenisRef: MutableRefObject<Lenis | null> = { current: null };
const defaultVelocityRef: MutableRefObject<number> = { current: 0 };

export const LandingLenisContext = createContext<LandingLenisContextValue>({
  lenisRef: defaultLenisRef,
  velocityRef: defaultVelocityRef,
  prefersReducedMotion: false,
});

export function useLandingLenisContext(): LandingLenisContextValue {
  return useContext(LandingLenisContext);
}

function subscribeReducedMotion(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
  mql.addEventListener('change', onStoreChange);
  return () => mql.removeEventListener('change', onStoreChange);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

/**
 * Reactive OS `prefers-reduced-motion: reduce` media query hook via `useSyncExternalStore`.
 * Reads synchronously so reduced-motion users never experience hidden text or inertia.
 */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
}

export interface UseLandingLenisOptions {
  /** Direct DOM ref for the top-edge `scaleX(...)` scroll progress bar (zero React re-renders) */
  readonly progressBarRef?: RefObject<HTMLDivElement | null>;
}

/**
 * Landing-scoped Lenis + GSAP ScrollTrigger driver.
 * Mounted ONLY inside `ModernLanding.tsx` (`/`) and destroyed cleanly on unmount
 * so operational routes (`/admin`, `/leaderboard`, `/profile`) keep crisp native scroll.
 */
export function useLandingLenis({
  progressBarRef,
}: UseLandingLenisOptions = {}): LandingLenisContextValue {
  const prefersReducedMotion = usePrefersReducedMotion();
  const lenisRef = useRef<Lenis | null>(null);
  const velocityRef = useRef<number>(0);

  useEffect(() => {
    const writeProgressScale = (rawProgress: number) => {
      const bar = progressBarRef?.current;
      if (!bar) return;
      const clamped = Math.max(0, Math.min(1, Number.isFinite(rawProgress) ? rawProgress : 0));
      bar.style.transform = `scaleX(${clamped.toFixed(4)})`;
    };

    const computeNativeProgress = () => {
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      return maxScroll > 0 ? window.scrollY / maxScroll : 0;
    };

    if (prefersReducedMotion) {
      lenisRef.current = null;
      velocityRef.current = 0;
      writeProgressScale(computeNativeProgress());

      const onNativeScroll = () => {
        writeProgressScale(computeNativeProgress());
      };

      window.addEventListener('scroll', onNativeScroll, { passive: true });
      window.addEventListener('resize', onNativeScroll, { passive: true });
      return () => {
        window.removeEventListener('scroll', onNativeScroll);
        window.removeEventListener('resize', onNativeScroll);
      };
    }

    const lenis = new Lenis({
      lerp: 0.1,
      smoothWheel: true,
      syncTouch: false,
      autoRaf: false,
      anchors: true,
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
      prevent: (node) =>
        document.documentElement.dataset.swapyDragging === 'true' ||
        Boolean(
          node.closest?.(
            '[data-lenis-prevent], [data-slot="dialog-content"], [role="dialog"], [data-swapy-dragging]',
          ),
        ),
    });

    lenisRef.current = lenis;
    writeProgressScale(computeNativeProgress());

    const unsubscribeScroll = lenis.on('scroll', (instance) => {
      velocityRef.current = instance.velocity;
      writeProgressScale(instance.progress);
      ScrollTrigger.update();
    });

    const onGsapTick = (timeSeconds: number) => {
      if (document.documentElement.dataset.swapyDragging === 'true') {
        velocityRef.current = 0;
        return;
      }
      lenis.raf(timeSeconds * 1000);
    };

    gsap.ticker.add(onGsapTick);
    gsap.ticker.lagSmoothing(0);

    const refreshRaf = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      window.cancelAnimationFrame(refreshRaf);
      unsubscribeScroll();
      gsap.ticker.remove(onGsapTick);
      lenis.destroy();
      lenisRef.current = null;
      velocityRef.current = 0;

      for (const trigger of ScrollTrigger.getAll()) {
        trigger.kill();
      }

      document.documentElement.classList.remove(
        'lenis',
        'lenis-smooth',
        'lenis-stopped',
        'lenis-scrolling',
      );
    };
  }, [prefersReducedMotion, progressBarRef]);

  return {
    lenisRef,
    velocityRef,
    prefersReducedMotion,
  };
}
