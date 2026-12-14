import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { showreel, works } from './data';
import { arrange } from './lib/layout';
import { todoList } from './lib/contacts';
import { canMorph, useReveal } from './lib/motion';
import { Filters, type Filter } from './components/Filters';
import { Grid } from './components/Grid';
import { Header } from './components/Header';
import { Intro } from './components/Intro';
import { Ticker } from './components/Ticker';
import { Showreel } from './components/Showreel';
import { StickyBar } from './components/StickyBar';
import { Viewer } from './components/Viewer';

const pauseAllVideos = () => document.querySelectorAll('video').forEach((v) => v.pause());
const HERO = 'view-transition-name';

export default function App() {
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<number | null>(null);
  const [hero, setHero] = useState(false); // the picture is flying between tile and full screen
  const [from, setFrom] = useState<{ id: string; src: string } | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closing = useReveal<HTMLElement>();

  const cells = useMemo(() => arrange(filter === 'all' ? works : works.filter((w) => w.category === filter)), [filter]);
  const shown = useMemo(() => cells.map((c) => c.item), [cells]);

  // The click handlers below are made once, so they read the newest values from here.
  const live = useRef({ open, shown });
  live.current = { open, shown };

  // Only one video plays at a time, anywhere on the page.
  useEffect(() => {
    const onPlay = (e: Event) => {
      document.querySelectorAll('video').forEach((v) => {
        if (v !== e.target) v.pause();
      });
    };
    document.addEventListener('play', onPlay, true);
    return () => document.removeEventListener('play', onPlay, true);
  }, []);

  // Tap a tile: the picture flies out of the tile to full screen.
  const openAt = useCallback((i: number, tile: HTMLElement) => {
    pauseAllVideos();
    opener.current = tile;
    const img = tile.querySelector('img');
    const item = live.current.shown[i];
    setFrom(img && item ? { id: item.id, src: img.currentSrc || img.src } : null);

    if (!img || !canMorph()) {
      setOpen(i);
      return;
    }
    img.style.setProperty(HERO, 'hero');
    const t = document.startViewTransition(() => {
      img.style.removeProperty(HERO);
      flushSync(() => {
        setHero(true);
        setOpen(i);
      });
    });
    t.ready.catch(() => {}); // skipped when the page is in the background. The viewer still opens.
    t.finished.catch(() => {}).finally(() => setHero(false));
  }, []);

  // Close: the picture flies back into its tile.
  const close = useCallback(() => {
    const index = live.current.open;
    const tile = index === null ? null : document.querySelector<HTMLElement>(`.tile[data-index="${index}"]`);
    const big = document.querySelector<HTMLElement>('.viewer .panel[aria-hidden="false"] .panel__media');
    const tileImg = tile?.querySelector('img');
    const finish = () => {
      setOpen(null);
      (tile ?? opener.current)?.focus({ preventScroll: true });
    };
    if (!tile || !tileImg || !big || !canMorph()) {
      finish();
      return;
    }
    // The person may have swiped to another picture. Bring its tile into view first.
    const r = tile.getBoundingClientRect();
    if (r.bottom < 80 || r.top > window.innerHeight - 80) tile.scrollIntoView({ block: 'center' });

    big.style.setProperty(HERO, 'hero');
    const t = document.startViewTransition(() => {
      big.style.removeProperty(HERO);
      flushSync(() => setOpen(null));
      tileImg.style.setProperty(HERO, 'hero');
      tile.focus({ preventScroll: true });
    });
    t.ready.catch(() => {});
    t.finished.catch(() => {}).finally(() => tileImg.style.removeProperty(HERO));
  }, []);

  return (
    <>
      <Intro />
      <div className="page" inert={open !== null}>
        {import.meta.env.DEV && todoList.length > 0 && (
          <p className="devnote">
            Dev note (not shown on the real site): src/config.ts still says TODO for {todoList.join(', ')}.
          </p>
        )}

        <Header />
        <Ticker />
        {showreel && <Showreel item={showreel} />}

        <Filters value={filter} onChange={setFilter} />

        {works.length > 0 ? (
          // key: a new filter builds the grid again, so the tiles come in one by one
          <Grid key={filter} cells={cells} onOpen={openAt} />
        ) : (
          <p className="empty">No photos yet. Run <code>npm run optimize</code>.</p>
        )}

        <section
          ref={closing.ref}
          className={closing.on ? 'closing closing--in' : 'closing'}
          style={{ transitionDelay: `${closing.delay}ms` }}
        >
          <h2 className="closing__title">Like what you see?</h2>
          <p lang="am" className="closing__am">ቀንዎን አሁኑኑ ያስይዙ።</p>
          <p className="closing__list">
            Wedding · <span lang="am">ሽምግልና · ክርስትና · ምርቃት</span> · School days · Events
          </p>
        </section>

        <footer className="footer">© 2026 Kidus Krative · Gondar</footer>
        <StickyBar />
      </div>

      {open !== null && <Viewer items={shown} index={open} placeholder={from} hero={hero} onIndex={setOpen} onClose={close} />}
    </>
  );
}
