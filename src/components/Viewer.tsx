import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { reducedMotion } from '../lib/motion';
import type { GridItem } from '../types';
import { ChevronIcon, CloseIcon, PlayIcon } from './Icons';

interface Props {
  items: GridItem[];
  index: number;
  /** The picture of the tile that was tapped. It is already on the phone, so the opening animation has something to show at once. */
  placeholder: { id: string; src: string } | null;
  /** True while the picture is flying out of the tile. */
  hero: boolean;
  onIndex: (i: number) => void;
  onClose: () => void;
}

const pad = (n: number) => String(n).padStart(2, '0');
const SETTLE_MS = 220;

/** From "a.webp 480w, b.webp 960w": the first file that is wide enough for this screen. */
function pick(srcset: string, need: number): string {
  const list = srcset
    .split(',')
    .map((s) => s.trim().split(' '))
    .map(([url, w]) => ({ url, w: parseInt(w, 10) }))
    .sort((a, b) => a.w - b.w);
  return (list.find((c) => c.w >= need) ?? list[list.length - 1]).url;
}

/** Show the small picture first. Swap to the sharp one when it is ready, so nothing ever flashes empty. */
function useSharp(item: GridItem, current: boolean, first?: string) {
  const wanted = pick(item.srcset, window.innerWidth * (window.devicePixelRatio || 1));
  const [src, setSrc] = useState(first ?? (current ? wanted : item.thumb));
  useEffect(() => {
    if (!current || src === wanted) return;
    let alive = true;
    const im = new Image();
    im.src = wanted;
    im.decode()
      .then(() => alive && setSrc(wanted))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [current, wanted, src]);
  return src;
}

function Panel({
  item,
  current,
  first,
  hero,
  style,
}: {
  item: GridItem;
  current: boolean;
  first?: string;
  hero: boolean;
  style: CSSProperties;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const shown = useSharp(item, current, first);

  // Opened by a tap, so the video can play with sound. If the phone says no, the play button is there.
  useEffect(() => {
    if (current && item.type === 'video') video.current?.play().catch(() => {});
  }, [current, item.type]);

  const media = {
    '--r': item.width / item.height,
    viewTransitionName: current && hero ? 'hero' : undefined,
  } as CSSProperties;

  // A TikTok plays inside TikTok's own player. Nothing from TikTok loads until this is the picture on screen.
  const tiktok = item.type === 'tiktok' && item.tiktok ? item.tiktok : null;

  return (
    <div className="panel" style={style} aria-hidden={!current}>
      {item.type === 'video' && current ? (
        <video ref={video} className="panel__media" style={media} src={item.src} poster={shown} controls playsInline preload="none" />
      ) : tiktok && current ? (
        <div className="panel__media embed" style={media}>
          {/* the cover picture is what flies out of the tile. The player opens on top of it when the flight is over. */}
          <img className="embed__poster" src={shown} alt={item.alt} draggable={false} />
          {!hero && (
            <iframe
              className="embed__frame"
              src={`https://www.tiktok.com/player/v1/${tiktok}?autoplay=1&muted=1&controls=1&progress_bar=1&play_button=1&volume_control=1&fullscreen_button=1&music_info=0&description=0&rel=0&native_context_menu=0&closed_caption=0`}
              title={item.alt}
              allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          )}
          {/* A player inside a frame takes all touches. These two strips at the sides stay ours, so swiping still works. */}
          <span className="embed__edge embed__edge--l" aria-hidden="true" />
          <span className="embed__edge embed__edge--r" aria-hidden="true" />
        </div>
      ) : (
        <>
          <img className="panel__media" style={media} src={shown} alt={item.alt} draggable={false} />
          {item.type !== 'photo' && (
            <span className="panel__play">
              <PlayIcon size={26} />
            </span>
          )}
        </>
      )}
    </div>
  );
}

/** Full-screen black viewer. Swipe left or right. Swipe down, press Esc, or use the Back button to close. */
export function Viewer({ items, index, placeholder, hero, onIndex, onClose }: Props) {
  const [dx, setDx] = useState(0);
  const [dy, setDy] = useState(0);
  const [settling, setSettling] = useState(false);
  const [enter] = useState(() => !hero && !reducedMotion()); // plain fade when the browser cannot fly the picture
  const stage = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; t: number; axis: 'x' | 'y' | null } | null>(null);
  const timer = useRef(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const last = items.length - 1;

  // Back button on the phone closes the viewer (and not the whole page).
  const requestClose = useCallback(() => {
    if (history.state?.viewer) history.back();
    else onCloseRef.current();
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = 'hidden';
    history.pushState({ viewer: true }, '');
    const onPop = () => onCloseRef.current();
    window.addEventListener('popstate', onPop);
    closeBtn.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener('popstate', onPop);
      window.clearTimeout(timer.current);
      html.style.overflow = before;
    };
  }, []);

  const slideTo = useCallback(
    (dir: 1 | -1) => {
      if (settling) return;
      const target = index + dir;
      if (target < 0 || target > last) return;
      const width = stage.current?.clientWidth ?? window.innerWidth;
      setSettling(true);
      setDx(-dir * width);
      timer.current = window.setTimeout(
        () => {
          setSettling(false);
          setDx(0);
          onIndex(target);
        },
        reducedMotion() ? 0 : SETTLE_MS,
      );
    },
    [index, last, onIndex, settling],
  );

  const snapBack = useCallback(() => {
    setSettling(true);
    setDx(0);
    setDy(0);
    timer.current = window.setTimeout(() => setSettling(false), reducedMotion() ? 0 : SETTLE_MS);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        requestClose();
        return;
      }
      if ((e.target as HTMLElement | null)?.tagName === 'VIDEO') return; // let the video use its own arrow keys
      if (e.key === 'ArrowRight') slideTo(1);
      else if (e.key === 'ArrowLeft') slideTo(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [requestClose, slideTo]);

  // ----- swipe: left/right = next/previous, down = close -----
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (settling || (e.pointerType === 'mouse' && e.button !== 0)) return;
    // On a video, leave the bottom strip to the video's own controls (the timeline).
    const el = e.target as HTMLElement;
    if (el.tagName === 'VIDEO' && e.clientY > el.getBoundingClientRect().bottom - 64) return;
    drag.current = { x: e.clientX, y: e.clientY, t: performance.now(), axis: null };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const mx = e.clientX - d.x;
    const my = e.clientY - d.y;
    if (!d.axis) {
      if (Math.max(Math.abs(mx), Math.abs(my)) < 8) return;
      d.axis = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
      try {
        e.currentTarget.setPointerCapture(e.pointerId); // keep getting moves even if the finger leaves the box
      } catch {
        /* some browsers refuse. The swipe still works. */
      }
    }
    if (d.axis === 'x') {
      const atEdge = (mx > 0 && index === 0) || (mx < 0 && index === last);
      setDx(atEdge ? mx * 0.25 : mx);
    } else {
      setDy(my > 0 ? my : my * 0.15);
    }
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.axis) return;
    const ms = Math.max(1, performance.now() - d.t);
    if (d.axis === 'y') {
      const my = e.clientY - d.y;
      if (my > 110 || (my > 40 && my / ms > 0.6)) requestClose();
      else snapBack();
      return;
    }
    const mx = e.clientX - d.x;
    const width = stage.current?.clientWidth ?? window.innerWidth;
    const dir: 1 | -1 = mx < 0 ? 1 : -1;
    const far = Math.abs(mx) > width * 0.2 || (Math.abs(mx) > 30 && Math.abs(mx) / ms > 0.5);
    const canGo = index + dir >= 0 && index + dir <= last;
    if (far && canGo) slideTo(dir);
    else snapBack();
  };
  const onCancel = () => {
    if (drag.current?.axis) snapBack();
    drag.current = null;
  };

  // The more you pull down, the smaller the picture and the lighter the black.
  const pull = Math.min(Math.max(dy, 0), 300) / 300;
  const slide = settling && !reducedMotion() ? `transform ${SETTLE_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)` : 'none';

  return (
    <div
      className={enter ? 'viewer viewer--in' : 'viewer'}
      style={{ background: `rgba(0, 0, 0, ${1 - pull * 0.75})` }}
      role="dialog"
      aria-modal="true"
      aria-label="Photo and video viewer"
    >
      <div
        className="viewer__stage"
        ref={stage}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
      >
        {[-1, 0, 1].map((o) => {
          const item = items[index + o];
          if (!item) return null;
          return (
            <Panel
              key={item.id}
              item={item}
              current={o === 0}
              first={placeholder?.id === item.id ? placeholder.src : undefined}
              hero={hero}
              style={{
                transform: `translate3d(calc(${o * 100}% + ${dx}px), ${dy}px, 0) scale(${1 - pull * 0.25})`,
                transition: slide,
              }}
            />
          );
        })}
      </div>

      <div className="viewer__top" style={{ opacity: Math.max(0, 1 - pull * 2.5) }}>
        <p className="viewer__count" aria-live="polite">
          {pad(index + 1)} / {pad(items.length)}
        </p>
        <button ref={closeBtn} type="button" className="viewer__btn" aria-label="Close" onClick={requestClose}>
          <CloseIcon size={22} />
        </button>
      </div>

      {items[index]?.type === 'tiktok' && items[index].link && (
        // Always there, so a TikTok that will not play inside the page is never a dead end.
        <a
          className="viewer__link"
          href={items[index].link}
          target="_blank"
          rel="noopener noreferrer"
          style={{ opacity: Math.max(0, 1 - pull * 2.5) }}
        >
          Open on TikTok
        </a>
      )}

      {index > 0 && (
        <button type="button" className="viewer__nav viewer__nav--prev" aria-label="Previous" onClick={() => slideTo(-1)}>
          <ChevronIcon dir="left" size={22} />
        </button>
      )}
      {index < last && (
        <button type="button" className="viewer__nav viewer__nav--next" aria-label="Next" onClick={() => slideTo(1)}>
          <ChevronIcon dir="right" size={22} />
        </button>
      )}
    </div>
  );
}
