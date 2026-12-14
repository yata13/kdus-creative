import raw from './data/media.json';
import { CATEGORIES, categoryInfo, type Category } from './categories';
import type { GridItem, MediaItem } from './types';

const all = raw as unknown as MediaItem[];

export const showreel = all.find((i) => i.category === 'showreel') ?? null;
export const logo = all.find((i) => i.category === 'logo') ?? null;

// Tiles never need more than 960 px. This keeps the first load light on mobile data.
function smallSizes(srcset: string): string {
  const parts = srcset.split(',').map((s) => s.trim());
  const small = parts.filter((p) => parseInt(p.split(' ')[1], 10) <= 960);
  return (small.length ? small : parts.slice(0, 1)).join(', ');
}

// Alt text: "Wedding photo 3" = the 3rd wedding photo.
const counter = new Map<string, number>();
export const works: GridItem[] = all
  .filter((i) => i.category !== 'showreel' && i.category !== 'logo')
  .sort((a, b) => a.order - b.order)
  .map((i) => {
    const category = i.category as Category;
    const kind = i.type === 'photo' ? 'photo' : 'video'; // a TikTok is a video too
    const key = `${category}-${kind}`;
    const n = (counter.get(key) ?? 0) + 1;
    counter.set(key, n);
    return {
      ...i,
      category,
      alt: `${categoryInfo(category).alt} ${kind} ${n}`,
      thumb: i.type === 'photo' ? i.src : (i.poster ?? ''),
      tileSet: smallSizes(i.srcset),
    };
  });

/** Only categories that have at least one photo or video get a chip. */
export const availableCategories = CATEGORIES.filter((c) => works.some((w) => w.category === c.id));
