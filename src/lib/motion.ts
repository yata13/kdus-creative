import { useEffect, useRef, useState } from 'react';

/** True when the phone says "less motion". Then we skip every animation. */
export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Can the picture fly from the tile to full screen? (View Transitions: Chrome, Edge, Safari 18+.) */
export const canMorph = () => typeof document.startViewTransition === 'function' && !reducedMotion();

// While the opening animation covers the page, the first tiles wait.
let introUntil = 0;
export const startIntro = () => {
  introUntil = performance.now() + 850;
};

/** Is this element on the screen right now? Used to move only the pictures people can see. */
export function useOnScreen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([entry]) => setSeen(Boolean(entry?.isIntersecting)));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return { ref, seen };
}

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
        const waitForIntro = Math.max(0, introUntil - performance.now());
        setDelay(onFirstScreen ? waitForIntro + Math.min(index, 8) * 80 : (index % 2) * 120);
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
