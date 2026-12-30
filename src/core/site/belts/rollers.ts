/** A driven roller conveyor, on which goods can wait close together and still roll off one by one. */
import { type Good, type GoodId, wordsOf } from '../goods';
import type { Kind, Made } from '../kind';
import type { Loose } from '../loose/make';
import type { LooseId } from '../loose/ready';
import { isNarrow, isTaken } from '../loose/taken';
import { capital } from '../products/words';
import { FIELDS, type Size, level, said } from './belt';
import { nextAt } from './parts/joint';
import { join, keep, layOn, settle, straight } from './parts/ride';
import { type ZoneMemory, type Zones, roll, roomIn, zoned } from './parts/zones';

interface Set extends Size {
  speed: number;
  hold: boolean;
}

export interface RollersMemory extends ZoneMemory {
  moving: boolean;
  /** What waits to come on and never can; '' for nothing. */
  small: GoodId | '';
}

/** The shortest zone, which is what a small box waits in, and about how far the rollers are apart (m). */
const ZONE = 0.32, PITCH = 0.08;
/** Anything shorter would tip or fall between the rollers. */
const TAKES = { takes: ['carton', 'box', 'tote', 'parcel'] satisfies LooseId[], carries: ({ size }: Loose): boolean => !isNarrow(size) };

/** How a conveyor of this length is divided: its zones, the rollers of each, and how far apart they are. */
export function rollersOf(length: number): { zones: number; each: number; pitch: number } {
  const zones = Math.max(1, Math.floor(length / ZONE + 1e-9)), each = Math.round(length / zones / PITCH);
  return { zones, each, pitch: length / zones / each };
}

const zones = ({ set: { length, height, hold } }: Made<Set>): Zones => ({ way: straight(length, height), count: rollersOf(length).zones, port: 'out', hold });
const carries = (good: Good): boolean => isTaken(TAKES, good.what);
const shape = level<Set>('rollers');

export const rollers: Kind<Set, RollersMemory> = {
  id: 'rollers',
  group: 'belts',
  label: 'Rollers',
  hint: 'Carries cartons and lets them wait close together',
  fields: { ...FIELDS, width: { ...FIELDS.width, min: 0.3 } },
  ...TAKES,
  ...shape,
  nests: (it, good) => (carries(good) ? shape.nests(it, good) : []),
  runs: {
    start: ({ set }) => ({ ...zoned(rollersOf(set.length).zones), moving: false, small: '' }),
    step(now) {
      const m = now.m;
      m.moving = roll(now, m, zones(now.it), now.it.set.speed * now.dt);
      const next = nextAt(now, 'in');
      m.small = next && !carries(next.good) ? next.good.what : '';
    },
    room: (now, _port, good) => (carries(good) ? roomIn(now, now.m, zones(now.it), good) : Math.min(0, roomIn(now, now.m, zones(now.it), good))),
    enter: (now, good, _port, over) => join(now.m.rides, zones(now.it).way, good, over),
    lay: (now, good, at) => (carries(good) ? layOn(now, now.m.rides, zones(now.it).way, now.it.set.width, good, at) : null),
    laid: (now, good) => settle(now.m.rides, zones(now.it).way, good),
    says: ({ rides, moving, small }) => (small ? { state: 'blocked', text: `${capital(wordsOf(small).many)} are too small for rollers`, wrong: true } : said(rides.length, moving)),
    adapt(now) {
      const m = now.m, z = zones(now.it), { ran, went, stood } = zoned(z.count);
      keep(now, m.rides, z.way, z);
      Object.assign(m, { ran: ran.map((v, k) => m.ran[k] ?? v), went, stood });
    },
  },
};
