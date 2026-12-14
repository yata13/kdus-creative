import type { Category } from './categories';

export type Orientation = 'portrait' | 'landscape' | 'square';

/** One entry of src/data/media.json (made by scripts/optimize.mjs) */
export interface MediaItem {
  id: string;
  category: Category | 'showreel' | 'logo';
  /** 'tiktok' = a video that plays from TikTok (we only keep its cover picture). */
  type: 'photo' | 'video' | 'tiktok';
  width: number;
  height: number;
  orientation: Orientation;
  /** Photos: the photo sizes. Videos and TikToks: the poster sizes. */
  srcset: string;
  /** Photos: the default image. Videos: the .mp4 file. TikToks: the cover picture. */
  src: string;
  poster: string | null;
  order: number;
  duration?: number;
  /** TikTok only: the video number, used to open the player */
  tiktok?: string;
  /** TikTok only: the link to the video on TikTok (for the "Open on TikTok" button) */
  link?: string;
}

/** A photo or video that shows in the grid */
export interface GridItem extends Omit<MediaItem, 'category'> {
  category: Category;
  /** Alt text, like "Wedding photo 3" */
  alt: string;
  /** The picture to show in a tile (photo, or the video poster) */
  thumb: string;
  /** Sizes for the tile only (up to 960 px wide). The big 1600 px size is kept for the viewer. */
  tileSet: string;
}
