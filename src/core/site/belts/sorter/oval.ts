/** The way round a sorter: two straights and two turns, counterclockwise, by the metres along it from the start of the first straight. */
import { flat, out, turned } from '../../frames';
import type { Made } from '../../kind';
import { LETTERS } from '../../parcels/labels';
import type { Settings, Spot } from '../../types';
import { type Drop, dropOf } from './drop';

export interface SorterSet extends Settings {
  exits: number;
  apart: number;
  ways: string;
  pace: number;
  height: number;
}

/** Of its turns, along the middle of the carriers, and how far those are apart at least (m). */
export const RADIUS = 1.8;
const PITCH = 0.8;
/** So much of each straight is for a way in, before its first exit (m). */
const LEAD = 3.6;

/** One way out, `s` being where it is along the loop and `at` its frame there: x goes out, y the way of the loop. */
export interface Exit {
  id: string;
  letter: string;
  s: number;
  at: Spot;
}

export interface Plan {
  straight: number;
  length: number;
  count: number;
  /** From one carrier to the next. */
  pitch: number;
  /** In the order parcels from the first way in come by. */
  exits: readonly Exit[];
  /** The ways in, by where along the loop they begin. */
  ways: readonly { id: string; s: number }[];
  drop: Drop;
}

/** `s` as metres from the start of the loop. */
export const round = (s: number, { length }: Pick<Plan, 'length'>): number => ((s % length) + length) % length;

/** Where the middle of a carrier is, x going its way. The second half is the first one turned by half a turn. */
export function along(oval: Pick<Plan, 'straight' | 'length'>, s: number): Spot {
  const { straight, length } = oval, gone = round(s, oval), far = gone % (length / 2), turn = Math.max(0, far - straight) / RADIUS;
  const p = turn ? { x: straight / 2 + RADIUS * Math.sin(turn), y: -RADIUS * Math.cos(turn), yaw: turn } : { x: far - straight / 2, y: -RADIUS, yaw: 0 };
  return gone < length / 2 ? p : { x: 0 - p.x, y: 0 - p.y, yaw: turned(p.yaw + Math.PI) };
}

function plan({ exits: each, apart, ways, pace }: SorterSet): Plan {
  const straight = LEAD + each * apart, length = 2 * (straight + Math.PI * RADIUS), count = Math.floor(length / PITCH), oval = { straight, length };
  const exits = ['a', 'b'].flatMap((side, half) => Array.from({ length: each }, (_, i): Exit => {
    const s = (half * length) / 2 + LEAD + (i + 0.5) * apart;
    return { id: `${side}${i + 1}`, letter: LETTERS[half * each + i], s, at: out(along(oval, s), flat(0, 0, -Math.PI / 2)) };
  }));
  return { ...oval, count, pitch: length / count, exits, ways: ['in', 'in2'].slice(0, ways === 'two' ? 2 : 1).map((id, half) => ({ id, s: (half * length) / 2 })), drop: dropOf(pace) };
}

const kept = new WeakMap<object, Plan>();

export function planOf({ set }: Pick<Made<SorterSet>, 'set'>): Plan {
  const p = kept.get(set) ?? plan(set);
  kept.set(set, p);
  return p;
}
