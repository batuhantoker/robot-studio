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

/** Whether a unit has that behind it, painted in whatever colour. */
export const hasHad = (done: readonly string[], step: string): boolean => (step === 'painted' ? !!colourOf(done) : done.includes(step));

/** The same words in the order of the line and each only once: those that look alike have the same ones. */
export function inOrder({ steps }: Pick<Product, 'steps'>, done: readonly string[]): string[] {
  const colour = colourOf(done), words = new Set(done);
  return steps.flatMap((s) => (s === 'painted' ? (colour ? [paintedIn(colour)] : []) : words.has(s) ? [s] : []));
}

/** Everything done up to a step and with it. */
export const upTo = ({ steps }: Product, step: string, colour?: ColourId): string[] =>
  steps.slice(0, steps.indexOf(step) + 1).map((s) => (s === 'painted' && colour ? paintedIn(colour) : s));

/** As what most come onto a line: with all that is welded, but before that is done; where nothing is, with the first of its parts. */
export const comesAs = ({ steps }: Product): string => steps[Math.max(0, steps.indexOf('welded') - 1)];

/** 'painted' for 'painted-red'. */
const stepOf = (word: string): string => (word.startsWith('painted-') ? 'painted' : word);

/** The parts that come right after something is done to the whole; the first ones for ''. */
function partsAfter({ parts }: Product, steps: readonly string[], work: string): string[] {
  const all = steps.slice(steps.indexOf(work) + 1), end = all.findIndex((s) => !(s in parts));
  return end < 0 ? all : all.slice(0, end);
}

/** What is done to the whole of anything, in this order. */
const WORKS = ['welded', 'primed', 'painted', 'checked'];

/** The steps of a product with those among them that it has no use for: as if they were done to it as soon as they can be. */
function inFull({ steps }: Product): string[] {
  const all = [...steps];
  WORKS.forEach((work, i) => { if (!all.includes(work)) all.splice(work === 'checked' ? all.length : (i && all.indexOf(WORKS[i - 1])) + 1, 0, work); });
  return all;
}

/** What has been done to a unit once that is another product: the same where that has all of these steps. Else the same has been done to the whole, and the same share of the parts that come after each of that is on. */
export function doneAs(from: Product, done: readonly string[], to: Product): string[] {
  const words = inOrder(from, done), had = new Set(words.map(stepOf)), colour = colourOf(done) ?? to.colours[0];
  if ([...had].every((s) => to.steps.includes(s))) return words;
  const [all, goal] = [from, to].map(inFull), last = Math.max(...[...had].map((s) => all.indexOf(s))), isPast = (work: string) => last > all.indexOf(work);
  return ['', ...WORKS].flatMap((work) => {
    const was = partsAfter(from, all, work), now = partsAfter(to, goal, work), share = was.length ? was.filter((s) => had.has(s)).length / was.length : Number(isPast(work));
    const isDone = to.steps.includes(work) && (from.steps.includes(work) ? had.has(work) : isPast(work));
    // One without its first part would be nothing.
    return [...(isDone ? [work === 'painted' ? paintedIn(colour) : work] : []), ...now.slice(0, Math.max(work ? 0 : 1, Math.round(share * now.length)))];
  });
}

/** The same for how far one may have come at the start. */
export function stateAs(from: Product, state: string, to: Product): string {
  const done = doneAs(from, upTo(from, state), to).map(stepOf);
  return (to.states.filter(([step]) => done.includes(step)).at(-1) ?? to.states[0])[0];
}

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
