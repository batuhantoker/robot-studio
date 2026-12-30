/** How the car comes about: the words that go into its `done`, in the order of the line, and what they make of it. */
import type { Vec3 } from '../../../math/linear/vec';
import type { GoodKind } from '../../goods';
import { type ColourId, COLOURS } from '../colours';
import { WHEEL } from './body/surface';
import { PANELS, type PanelId } from './panels';

/** A panel's own name says that it is on. What is done to the whole car stands between them. */
export const STEPS = [
  'floor', 'side-left', 'side-right', 'roof', 'welded',
  'door-front-left', 'door-rear-left', 'bonnet', 'door-front-right', 'door-rear-right', 'tailgate',
  'primed', 'painted',
  'windscreen', 'window-rear', 'windows-left', 'windows-right', 'bumper-front', 'bumper-rear',
  'wheel-front-left', 'wheel-front-right', 'wheel-rear-left', 'wheel-rear-right',
  'checked',
] as const satisfies readonly (PanelId | 'welded' | 'primed' | 'painted' | 'checked')[];
export type Step = (typeof STEPS)[number];

/** The word for having been painted in one colour. */
export const paintedIn = (colour: ColourId): string => `painted-${colour}`;

/** The colour it has been painted in, the last one if more than once; null before that. */
export function colourOf(done: readonly string[]): ColourId | null {
  const word = done.filter((w) => w === 'painted' || w.startsWith('painted-')).at(-1);
  if (!word) return null;
  const colour = word.slice('painted-'.length);
  return colour in COLOURS ? (colour as ColourId) : 'blue';
}

/** The same words in the order of the line and each only once: cars that look alike have the same ones. */
export function inOrder(done: readonly string[]): string[] {
  const colour = colourOf(done), words = new Set(done);
  return STEPS.flatMap((s) => (s === 'painted' ? (colour ? [paintedIn(colour)] : []) : words.has(s) ? [s] : []));
}

/** Everything done up to a step and with it. */
export const upTo = (step: Step, colour?: ColourId): string[] =>
  STEPS.slice(0, STEPS.indexOf(step) + 1).map((s) => (s === 'painted' && colour ? paintedIn(colour) : s));

export const isPanel = (word: string): word is PanelId => word in PANELS;
export const panelsOn = (done: readonly string[]): PanelId[] => [...new Set(done.filter(isPanel))];

/** What it weighs so far (kg). */
export const massOf = (done: readonly string[]): number => panelsOn(done).reduce((sum, id) => sum + PANELS[id].mass, 0);

/** The box round what is there, in the car's frame (m): its lowest and its highest corner. */
export function boxOf(done: readonly string[]): { low: Vec3; high: Vec3 } {
  const low: Vec3 = [Infinity, Infinity, Infinity], high: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const { at, size } of panelsOn(done).map((id) => PANELS[id])) for (let k = 0; k < 3; k++) {
    low[k] = Math.min(low[k], at[k] - (k < 2 ? size[k] / 2 : 0));
    high[k] = Math.max(high[k], at[k] + (k < 2 ? size[k] / 2 : size[k]));
  }
  return { low, high };
}

const { low, high } = boxOf(STEPS);
/** The finished car, as a good among others. */
export const CAR: GoodKind = { label: 'Car', size: [high[0] - low[0], high[1] - low[1], high[2] - low[2]], mass: massOf(STEPS) };

/** So far the wheels hang below the body's underside, where the car's own z is 0 (m). */
export const HANG = WHEEL.r - WHEEL.z;
