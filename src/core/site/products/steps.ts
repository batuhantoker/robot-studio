/** How a product comes about: the words in its `done`, and what they make of it. */
import type { Vec3 } from '../../math/linear/vec';
import { type ColourId, COLOURS } from './colours';
import type { Product } from './product';

/** The word for having been painted in one colour. */
export const paintedIn = (colour: ColourId): string => `painted-${colour}`;

/** The colour it has been painted in, the last one if more than once; null before that. */
export function colourOf(done: readonly string[]): ColourId | null {
  const word = done.filter((w) => w === 'painted' || w.startsWith('painted-')).at(-1);
  if (!word) return null;
  const colour = word.slice('painted-'.length);
  return colour in COLOURS ? (colour as ColourId) : 'blue';
}

/** The same words in the order of the line and each only once: those that look alike have the same ones. */
export function inOrder({ steps }: Product, done: readonly string[]): string[] {
  const colour = colourOf(done), words = new Set(done);
  return steps.flatMap((s) => (s === 'painted' ? (colour ? [paintedIn(colour)] : []) : words.has(s) ? [s] : []));
}

/** Everything done up to a step and with it. */
export const upTo = ({ steps }: Product, step: string, colour?: ColourId): string[] =>
  steps.slice(0, steps.indexOf(step) + 1).map((s) => (s === 'painted' && colour ? paintedIn(colour) : s));

export const partsOn = ({ parts }: Product, done: readonly string[]): string[] => [...new Set(done.filter((word) => word in parts))];

/** What it weighs so far (kg). */
export const massOf = (product: Product, done: readonly string[]): number => partsOn(product, done).reduce((sum, id) => sum + product.parts[id].mass, 0);

/** The box round what is there (m): its lowest and its highest corner. */
export function boxOf(product: Product, done: readonly string[]): { low: Vec3; high: Vec3 } {
  const low: Vec3 = [Infinity, Infinity, Infinity], high: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const { at, size } of partsOn(product, done).map((id) => product.parts[id])) for (let k = 0; k < 3; k++) {
    low[k] = Math.min(low[k], at[k] - (k < 2 ? size[k] / 2 : 0));
    high[k] = Math.max(high[k], at[k] + (k < 2 ? size[k] / 2 : size[k]));
  }
  return { low, high };
}
