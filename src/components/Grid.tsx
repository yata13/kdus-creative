import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { categoryInfo } from '../categories';
import type { Cell } from '../lib/layout';
import { useOnScreen, useReveal } from '../lib/motion';
import type { GridItem } from '../types';
import { PlayIcon } from './Icons';

const pad = (n: number) => String(n).padStart(2, '0');

// How wide a tile is, so the phone downloads the right size.
// One cell = (min(100vw, 600px) - 72px) / 6, plus 8px gaps between cells.
// The 0.9 is on purpose: a phone with a very sharp screen takes the next smaller file
// when the tile is only just bigger than it. You cannot see the difference, and it saves data.
const sizesFor = (cols: number) => `calc(0.9 * ${cols} * (min(100vw, 600px) - 72px) / 6 + ${(cols - 1) * 8}px)`;

// The first tiles are on screen at once: no lazy loading for them.
const EAGER = 3;

type Open = (index: number, tile: HTMLElement) => void;

function Tile({ cell, index, onOpen }: { cell: Cell<GridItem>; index: number; onOpen: Open }) {
  const { item, cols } = cell;
  const cat = categoryInfo(item.category);
  const eager = index < EAGER;
  const video = item.type !== 'photo'; // video file or TikTok

  // The picture fades in when it has loaded. The grey tile shows until then.
  const img = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (img.current?.complete) setLoaded(true); // it was already in the cache
  }, []);
  // The picture moves slowly, but only while it is on the screen (kind to cheap phones).
  const { ref: box, seen } = useOnScreen<HTMLButtonElement>();

  return (
    <button
      ref={box}
      type="button"
      className={['tile', loaded && 'tile--loaded', seen && 'tile--live', !item.thumb && 'tile--blank'].filter(Boolean).join(' ')}
      data-index={index}
      onClick={(e) => onOpen(index, e.currentTarget)}
      aria-label={`Open ${item.alt}`}
    >
      {item.thumb && (
        <img
          ref={img}
          src={item.thumb}
          srcSet={item.tileSet}
          sizes={sizesFor(cols)}
          width={item.width}
          height={item.height}
          alt={item.alt}
          loading={eager ? undefined : 'lazy'}
          decoding={eager ? undefined : 'async'}
          fetchPriority={index === 0 ? 'high' : undefined}
          onLoad={() => setLoaded(true)}
        />
      )}
      <span className="tile__num">{pad(index + 1)}</span>
      {video && (
        <>
          <span className="tile__video">
            <span className="dot dot--sm" aria-hidden="true" />
            VIDEO
          </span>
          <span className="tile__play">
            <PlayIcon size={18} />
          </span>
        </>
      )}
      <span className="tile__cat">
        <span lang={cat.lang}>{cat.label}</span>
      </span>
    </button>
  );
}

function GridCell({ cell, index, onOpen }: { cell: Cell<GridItem>; index: number; onOpen: Open }) {
  const { ref, on, delay } = useReveal<HTMLLIElement>(index);
  const style = {
    gridColumn: `span ${cell.cols}`,
    gridRow: `span ${cell.rows}`,
    '--d': `${delay}ms`,
  } as CSSProperties;
  return (
    <li ref={ref} className={on ? 'cell cell--in' : 'cell'} style={style}>
      <Tile cell={cell} index={index} onOpen={onOpen} />
    </li>
  );
}

export function Grid({ cells, onOpen }: { cells: Cell<GridItem>[]; onOpen: Open }) {
  return (
    <ul className="grid">
      {cells.map((cell, i) => (
        <GridCell key={cell.item.id} cell={cell} index={i} onOpen={onOpen} />
      ))}
    </ul>
  );
}
