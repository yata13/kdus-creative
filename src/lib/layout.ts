// The bento grid: 6 columns, square cells. Each tile spans [columns, rows].

export type Span = [cols: number, rows: number];

// "All" uses this pattern again and again. It is split in 4 blocks.
// Each block fills its rows exactly, so there are no holes between blocks.
const BLOCKS: Span[][] = [
  [[4, 6], [2, 3], [2, 3], [6, 3]],
  [[3, 5], [3, 2], [3, 3]],
  [[2, 2], [4, 4], [2, 2]],
  [[2, 3], [4, 3]],
];

// When the last block is not complete, these shapes close the grid with no hole.
const TAILS: Record<number, Span[]> = {
  1: [[6, 4]],
  2: [[3, 5], [3, 5]],
  3: [[4, 6], [2, 3], [2, 3]],
};

/** The tile sizes for `count` items. */
export function slotsFor(count: number): Span[] {
  if (count === 1) return [[6, 6]]; // one item: one big tile
  const out: Span[] = [];
  let left = count;
  for (let b = 0; left > 0; b++) {
    const block = BLOCKS[b % BLOCKS.length];
    if (left >= block.length) {
      out.push(...block);
      left -= block.length;
    } else {
      out.push(...TAILS[left]);
      left = 0;
    }
  }
  return out;
}

const ratioOf = ([c, r]: Span, cell = 70, gap = 8) => (c * cell + (c - 1) * gap) / (r * cell + (r - 1) * gap);

export interface Cell<T> {
  item: T;
  cols: number;
  rows: number;
}

/**
 * Give each item a tile. Vertical media goes in tall tiles, landscape in wide
 * tiles, so there is little cropping. The order stays close to the order in
 * scripts/media.config.json (it only looks a few items ahead).
 */
export function arrange<T extends { width: number; height: number }>(items: T[]): Cell<T>[] {
  const slots = slotsFor(items.length);
  const pool = [...items];
  return slots.map((span) => {
    const want = ratioOf(span);
    let best = 0;
    let bestScore = Infinity;
    pool.slice(0, 5).forEach((it, i) => {
      const score = Math.abs(Math.log(it.width / it.height / want)) + i * 0.08;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
    const [item] = pool.splice(best, 1);
    return { item, cols: span[0], rows: span[1] };
  });
}
