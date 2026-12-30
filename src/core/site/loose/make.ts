/** Makes a loose good of what a stage has written down for it. */
import type { Vec3 } from '../../math/linear/vec';
import { type Called, nounOf, pluralOf } from '../products/words';
import type { LooseData } from './data';
import { GOODS, type GoodKind, type LooseId } from './ready';

export interface Loose extends GoodKind, Called {
  id: string;
  /** The one that comes with the studio that it behaves like; itself for those. */
  like: LooseId;
  /** They aren't all as high and as heavy: that is left to chance. */
  varies?: true;
  color?: string;
}

/** From the smallest that can be held to the largest that conveyors, their rails and their housings are made for (m), and how heavy it can be (kg). */
export const LEAST: Readonly<Vec3> = [0.03, 0.03, 0.02], LARGEST: Readonly<Vec3> = [0.6, 0.4, 0.3], WEIGHS = [0.01, 50] as const;

/** These are drums: as wide as they are long. */
export const isRound = (like: LooseId): boolean => like === 'bar';

const room = ([l, w, h]: Readonly<Vec3>): number => l * w * h;

/** As heavy for its size as what it is like, to two digits (kg). */
export function massOf(like: LooseId, size: Readonly<Vec3>): number {
  const from: GoodKind = GOODS[like], mass = +((from.mass * room(size)) / room(from.size)).toPrecision(2);
  return Math.min(Math.max(mass, WEIGHS[0]), WEIGHS[1]);
}

export function makes(id: string, { like, name, one, many, size, mass, steel, color }: LooseData): Loose {
  const from: GoodKind = GOODS[like], label = name ?? from.label, noun = one ?? nounOf(label), large = size ?? from.size, isSteel = steel ?? from.steel;
  return {
    id, like, label, one: noun, many: many ?? pluralOf(noun), size: large, mass: mass ?? (size ? massOf(like, size) : from.mass),
    ...(isSteel && { steel: true }), ...(color && { color }), ...(like === 'parcel' && !size && { varies: true as const }),
  };
}
