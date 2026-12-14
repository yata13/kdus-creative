export type Category = 'wedding' | 'shimgilina' | 'christening' | 'graduation' | 'school' | 'events';

export interface CategoryInfo {
  id: Category;
  /** Text on the chip and the small pill on each tile */
  label: string;
  lang: 'en' | 'am';
  /** English name used in alt text, like "Wedding photo 3" */
  alt: string;
}

// The order here is the order of the filter chips.
export const CATEGORIES: CategoryInfo[] = [
  { id: 'wedding', label: 'Wedding', lang: 'en', alt: 'Wedding' },
  { id: 'shimgilina', label: 'ሽምግልና', lang: 'am', alt: 'Shimgilina' },
  { id: 'christening', label: 'ክርስትና', lang: 'am', alt: 'Christening' },
  { id: 'graduation', label: 'ምርቃት', lang: 'am', alt: 'Graduation' },
  { id: 'school', label: 'School days', lang: 'en', alt: 'School days' },
  { id: 'events', label: 'Events', lang: 'en', alt: 'Event' },
];

export const categoryInfo = (id: Category): CategoryInfo => CATEGORIES.find((c) => c.id === id)!;
