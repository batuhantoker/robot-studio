/** Which of several robots that all do a job to take. */
import type { Total } from './types';

export interface Candidate {
  /** What the stage makes with it (parts an hour). */
  rate: number;
  cost: Total;
}

/** A stand-in for the real stage isn’t better than this: less of a difference may be chance. */
export const EVEN = 0.1;

const about = ({ cost: { low, high } }: Candidate): number => (low + high) / 2;

/** The one that costs least, in the middle between its lowest and highest price; one with a part that has no price only where all have. */
export function cheapest<T extends Candidate>(all: readonly T[]): T | null {
  const known = all.filter((c) => !c.cost.unpriced), from = known.length ? known : all;
  return from.length ? from.reduce((best, c) => (about(c) < about(best) ? c : best)) : null;
}

/** Those that make as much as the best one does. */
export function quickest<T extends Candidate>(all: readonly T[]): T[] {
  const most = Math.max(...all.map((c) => c.rate));
  return all.filter((c) => c.rate >= (1 - EVEN) * most);
}
