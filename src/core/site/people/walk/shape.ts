/** What somebody takes up seen from above: their body, and what they carry where it reaches out in front of them. */
import { deepOf } from '../hands/load';
import { PERSON } from '../person';
import type { Disc } from '../ways/floor';
import type { Someone } from './others/crowd';
import type { Load, WalkerMemory } from './walker';

/** Air they keep to others on their way (m). */
export const AIR = 0.06;

type Seen = Pick<Someone, 'x' | 'y' | 'yaw' | 'r'> & { m: Pick<WalkerMemory, 'load'> | null };

/** From somebody's middle to the middle of what they carry (m); 0 when it doesn't reach past them. */
export const frontOf = (load: Load | null): number => (load && load.x + Math.min(load.size[0], load.size[1]) / 2 > PERSON.r + 0.15 ? load.x : 0);

/** How far what they carry reaches beyond the circle they take up (m). */
export const reachOf = (load: Load | null): number => (load ? Math.max(0, load.x + deepOf(load.size, load.yaw) / 2 - PERSON.r) : 0);

/** Half of how wide somebody is with what they carry (m). */
export const halfOf = (load: Load | null): number => (frontOf(load) ? Math.max(PERSON.r, load!.size[0] / 2, load!.size[1] / 2) : PERSON.r);

export function discsOf({ x, y, yaw, r, m }: Seen): Disc[] {
  const load = m?.load ?? null, ahead = frontOf(load), body = { x, y, r };
  return ahead ? [body, { x: x + ahead * Math.cos(yaw), y: y + ahead * Math.sin(yaw), r: halfOf(load) }] : [body];
}

/** What is kept free of somebody's middle who carries `load`, so that nobody is walked into. */
export const blocksOf = (all: readonly Someone[], load: Load | null, air: number): Disc[] => all.flatMap(discsOf).map(({ x, y, r }) => ({ x, y, r: r + halfOf(load) + air }));

/** The air between two of them (m); below 0 where they are in each other. */
export function airBetween(a: readonly Disc[], b: readonly Disc[]): number {
  let least = Infinity;
  for (const p of a) for (const q of b) least = Math.min(least, Math.hypot(p.x - q.x, p.y - q.y) - p.r - q.r);
  return least;
}
