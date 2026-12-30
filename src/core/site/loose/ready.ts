/** The loose goods that come with the studio. */
import type { Vec3 } from '../../math/linear/vec';

export interface GoodKind {
  label: string;
  /** Length, width and height (m), upright as it rides. */
  size: Vec3;
  /** kg. */
  mass: number;
  /** So that a magnet holds it. */
  steel?: boolean;
}

/** What lies loose on belts, shelves and pallets. */
export const GOODS = {
  carton: { label: 'Carton', size: [0.5, 0.4, 0.3], mass: 6 },
  box: { label: 'Small box', size: [0.3, 0.2, 0.15], mass: 2 },
  tote: { label: 'Tote', size: [0.6, 0.4, 0.22], mass: 6 },
  blank: { label: 'Metal block', size: [0.12, 0.05, 0.06], mass: 1 },
  bar: { label: 'Round bar', size: [0.054, 0.054, 0.1], mass: 1.8, steel: true },
  parcel: { label: 'Parcel', size: [0.4, 0.3, 0.18], mass: 4 },
} satisfies Record<string, GoodKind>;

export type LooseId = keyof typeof GOODS;

/** The color that each comes in. */
export const COLORS: Readonly<Record<LooseId, string>> = { carton: '#c8a278', box: '#c8a278', tote: '#2c64b4', blank: '#a3a9af', bar: '#a3a9af', parcel: '#c8a278' };
