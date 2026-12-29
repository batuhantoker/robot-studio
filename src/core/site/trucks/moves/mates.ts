/** The other trucks on a stage: where they are going to be, and who of two goes first. */
import type { Disc, Point } from '../../people/ways/floor';
import { TRUCK, boxAt } from '../body';
import type { There } from '../ways/along';
import { TURNS, bulksOf } from '../ways/fits';
import type { Driven, Driver, Way } from './drive';

/** Slower than this somebody stands (m/s). */
export const STILL = 0.05;
/** Air to people who stand there, and how far apart the lines of two trucks are that can pass each other (m). */
const BESIDE = 0.08, APART = 1.35;
/** From its middle to its corners, and what is left of `APART` then for the other (m). */
export const HALF = Math.hypot(TRUCK.long, TRUCK.wide) / 2, ALONG = APART - HALF;
/** To be at one place one after the other is enough if so many seconds are between them; and so long it takes to turn between two legs (s). */
const GAP = 5, TURNING = 3;
/** Held up for so long it won't get on by itself (s). */
export const HELD = 4;

export interface Goer extends Driven {
  /** Until when it doesn't look for a way (s), and the truck it lets go first, or `SOMEBODY`. */
  lost: number;
  after: string;
  /** Who is to make way for it, and the room it needs to go on. */
  asks: string;
  wants: Disc[];
  /** Whom it makes way for itself, and until when at the most (s); and whom it couldn't. */
  yields: string;
  until: number;
  stays: string;
}
export type Going<M extends Goer = Goer> = Driver<M>;

/** Whoever stands where there is no other way. */
export const SOMEBODY = 'somebody';

/** The other trucks, by their ids. */
export const mates = <M extends Goer>({ id, around }: Driver<M>): [string, M][] =>
  [...around.layout.items.values()].flatMap(({ item, kind }): [string, M][] => (kind.id === 'truck' && item.id !== id ? [[item.id, around.memory(item.id) as M]] : []));

/** Who stands on the floor, the trucks among them only if they are `met`; one that is on its way is where it is going to. */
export function thereFor(now: Driver, met = true): There {
  const { around, around: { layout } } = now, blocks = [], others = [];
  for (const b of around.bodies()) {
    if (b.part !== undefined && !met) continue;
    if (layout.items.has(b.id) && (around.memory(b.id) as { speed?: number }).speed! > STILL) {
      const end = b.part === 0 ? (around.memory(b.id) as Driven).way?.berth : null;
      if (end) {
        blocks.push({ x: end.x, y: end.y, r: TRUCK.wide + BESIDE });
        others.push(boxAt(end));
      }
      continue;
    }
    blocks.push({ x: b.x, y: b.y, r: Math.min(b.r, b.part === undefined ? b.r : TRUCK.wide / 2) + TRUCK.wide / 2 + BESIDE });
    others.push(...bulksOf(around, b));
  }
  return { blocks, others };
}

/** What is left of a way, from where the truck is on it, and in how many seconds it will be at each point. */
function ahead({ legs, leg, s }: Pick<Way, 'legs' | 'leg' | 's'>, pace: number): [x: number, y: number, t: number][] {
  let t = 0;
  return legs.slice(leg).flatMap(({ line }, i) => {
    const by = line.length > 1 ? Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1]) : 0;
    if (i) t += TURNING;
    return line.slice(i ? 0 : Math.floor(s / (by || 1))).map(([x, y], k): [number, number, number] => [x, y, (t += k ? by / pace : 0)]);
  });
}

export const restOf = (way: Pick<Way, 'legs' | 'leg' | 's'>): Point[] => ahead(way, 1).map(([x, y]) => [x, y]);

/** The room it takes up on the rest of its way, more where it turns on the spot. */
export const roomOf = (way: Pick<Way, 'legs' | 'leg' | 's'>): Disc[] => [
  ...restOf(way).filter((_, i, { length }) => i % 3 === 0 || i === length - 1).map(([x, y]) => ({ x, y, r: ALONG })),
  ...way.legs.slice(way.leg + 1).map(({ line: [[x, y]] }) => ({ x, y, r: TURNS })),
];

/** How far it still is to where it is going (m). */
export const leftOf = (way: Way): number => restOf(way).reduce((sum, [x, y], i, all) => (i ? sum + Math.hypot(x - all[i - 1][0], y - all[i - 1][1]) : 0), 0);

const paceOf = (now: Driver, id: string): number => Number(now.around.layout.items.get(id)!.it.set.pace);

/** Another truck that would be at the same place on the way at about the same time; '' without one. One that is held up itself is only in the way where it stands. */
export function crosses(now: Going, way: Way): string {
  const own = ahead(way, paceOf(now, now.id));
  return mates(now).find(([id, { way: other, stuck }]) => other && stuck < HELD && ahead(other, paceOf(now, id)).some(([x, y, t]) =>
    own.some(([u, v, w]) => Math.abs(w - t) < GAP && Math.abs(u - x) < APART && Math.hypot(u - x, v - y) < APART)))?.[0] ?? '';
}

/** Who has only one way out goes before who can choose, then who carries something, and last who has nothing to do. */
export function goesFirst(a: string, one: Goer, b: string, other: Goer): boolean {
  const rank = (id: string, { berth, load, in: at }: Goer) => (berth && berth.of !== id ? 4 : 0) + (load ? 2 : 0) + (at === 'home' ? 0 : 1);
  return (rank(a, one) - rank(b, other) || (a < b ? 1 : -1)) > 0;
}
