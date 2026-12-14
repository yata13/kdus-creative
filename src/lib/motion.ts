import { useEffect, useRef, useState } from 'react';

/** True when the phone says "less motion". Then we skip every animation. */
export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Can the picture fly from the tile to full screen? (View Transitions: Chrome, Edge, Safari 18+.) */
export const canMorph = () => typeof document.startViewTransition === 'function' && !reducedMotion();

/**
 * Fade-and-rise when an element scrolls into view.
 * `index` makes neighbours come in one after the other.
 */
export function useReveal<T extends HTMLElement>(index = 0) {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(() => reducedMotion() || !('IntersectionObserver' in window));
  const [delay, setDelay] = useState(0);

  useEffect(() => {
    if (on) return;
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        const onFirstScreen = entry.boundingClientRect.top < window.innerHeight;
        setDelay(onFirstScreen ? Math.min(index, 8) * 55 : (index % 2) * 60);
        setOn(true);
        io.disconnect();
      },
      { rootMargin: '0px 0px -6% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [on, index]);

  return { ref, on, delay };
}
