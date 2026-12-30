/** An inspection station in a line: a camera looks at every part, good ones ride on, and those it turns down are pushed out. */
import { DEEP, FIELDS, SIDE, leg } from '../belts/belt';
import { over } from '../belts/parts/rails';
import { type Ride, type Way, join, keep, straight } from '../belts/parts/ride';
import { type StripMemory, hanging } from '../belts/parts/strips';
import { upon } from '../frames';
import type { Good } from '../goods';
import type { ChoiceField, Kind, Made, NumberField, Solid } from '../kind';
import { capital } from '../products/words';
import type { Now } from '../run/behaviour';
import { type Lies, aGood, refused, roomTo } from './inline/entry';
import { carry, halfOf, riding } from './inline/row';
import { fill } from './inspection/box';
import { type Line, lineOver } from './inspection/look';
import { type Out, type Paddle, apart, homeOf, isBefore, isHome, resting, sweep } from './inspection/paddle';
import { BIN, CAMERA, ENDS, HOLD, HOOD, LONG, OUT, PADDLE, edgeOf, mouthOf, parkOf, portOf, roomy } from './inspection/size';

export interface InspectionSet extends Record<string, number | string> {
  bad: number;
  side: string;
  width: number;
  height: number;
  speed: number;
}

export interface InspectionMemory {
  rides: Ride[];
  /** How far its two belts have run (m). */
  ran: number[];
  /** Which goods on it the camera has seen, and which of them is turned down and on its way out; '' for none. */
  seen: string[];
  out: string;
  paddle: Paddle;
  /** In the mouth of the box. */
  strips: StripMemory;
  /** The line of light, while it runs over a part. */
  line: Line | null;
  /** How many it has passed and turned down, what it said of the last one, and when (s). */
  passed: number;
  turned: number;
  last: '' | 'good' | 'bad';
  shot: number;
  moving: boolean;
  /** One that is turned down waits, as the line at the side has no room. */
  full: boolean;
  /** Why the next one can't come in. */
  refused: string;
}

const bad: NumberField = { type: 'number', label: 'Turns down', hint: 'So many of a hundred parts are bad', min: 0, max: 50, step: 1, start: 5, unit: '%' };
const side: ChoiceField = { type: 'choice', label: 'Side', hint: 'Where a line for bad parts can start; else they go into its box', options: [['left', 'Left'], ['right', 'Right']], start: 'left' };

export const handOf = (side: string): 1 | -1 => (side === 'right' ? -1 : 1);
const lane = ({ set: { height } }: Made<InspectionSet>): Way => straight(LONG, height);
const why = ({ set: { width } }: Made<InspectionSet>) => (good: Good, lies: Lies): string => (over(good, lies, roomy(width)) > 0 ? `${capital(aGood(good))} hangs too far over the edge` : '');

/** Bad ones go out by the side where a line is joined there, else the other way into the box. */
function outOf({ id, it: { set }, around }: Now<InspectionSet, InspectionMemory>): Out {
  const joined = around.layout.next.has(`${id}.side`), hand = handOf(set.side);
  return { width: set.width, joined, dir: joined ? hand : hand > 0 ? -1 : 1 };
}

/** Whether one that is turned down is on its way out, and doesn't just wait behind others. */
export const turnsDown = ({ out, moving, rides }: InspectionMemory): boolean => !!out && (moving || rides.every((r) => r.good !== out));

/** The camera takes a picture of a part right under it, or of a long one as far as it gets. */
function look({ m, it, time, chance }: Pick<Now<InspectionSet, InspectionMemory>, 'm' | 'it' | 'time' | 'chance'>, goods: ReadonlyMap<string, Good>): void {
  m.seen = m.seen.filter((id) => goods.has(id));
  for (const r of m.rides) {
    const good = goods.get(r.good)!;
    if (m.seen.includes(r.good) || (r.s < CAMERA && r.s + halfOf(good, r) < HOLD - 1e-6)) continue;
    // What was turned down once doesn't get better.
    const is = good.done.includes('rejected') || chance() < it.set.bad / 100 ? 'bad' : 'good', mark = is === 'bad' ? 'rejected' : 'checked';
    m.seen.push(r.good);
    if (!good.done.includes(mark)) good.done.push(mark);
    m[is === 'bad' ? 'turned' : 'passed']++;
    [m.last, m.shot] = [is, time];
  }
}

function solids({ set: { side, width, height } }: Made<InspectionSet>, m?: InspectionMemory): Solid[] {
  const hand = handOf(side), edge = edgeOf(width), at = (s: number) => s - LONG / 2, hood = at((HOOD.from + HOOD.to) / 2), long = HOOD.to - HOOD.from, paddle = m?.paddle.y ?? hand * parkOf(width);
  const box = (part: string, x: number, y: number, z: number, size: Solid['size'], moves?: true): Solid => ({ part, shape: 'box', at: upon(z, x, y), size, ...(moves && { moves }) });
  return [
    box('belt', 0, 0, height - DEEP, [LONG, width + 2 * SIDE, DEEP]),
    ...[-1, 1].map((i) => leg(i * (LONG / 2 - 0.15), width + 2 * SIDE, height - DEEP)),
    ...[-1, 1].map((i) => box('hood', hood, i * (edge - HOOD.wall / 2), height, [long, HOOD.wall, HOOD.opening])),
    box('hood', hood, 0, height + HOOD.opening, [long, 2 * edge, HOOD.high - HOOD.opening]),
    box('camera', hood, 0, height + HOOD.high, [0.2, 0.16, 0.16]),
    box('screen', at(HOOD.from + 0.2), -hand * (edge - 0.08), height + HOOD.high + 0.04, [0.38, 0.12, 0.3]),
    box('rail', at(HOOD.to + 0.045), 0, height + PADDLE.arm + 0.06, [0.09, 2 * parkOf(width) + 0.14, 0.1]),
    box('arm', at((HOOD.to + 0.09 + OUT) / 2), paddle, height + PADDLE.arm, [OUT - HOOD.to - 0.03, 0.06, 0.06], true),
    box('paddle', at(OUT), paddle, height + PADDLE.low, [PADDLE.long, PADDLE.thick, PADDLE.arm - PADDLE.low], true),
    box('box', at(OUT), -hand * (mouthOf(width) + BIN.deep / 2), 0, [BIN.long, BIN.deep, height + BIN.high]),
  ];
}

export const inspection: Kind<InspectionSet, InspectionMemory> = {
  id: 'inspection',
  group: 'machines',
  label: 'Inspection',
  hint: 'Looks at every part and can turn it down',
  fields: { bad, side, width: FIELDS.width, height: FIELDS.height, speed: FIELDS.speed },
  solids,
  ports: ({ set: { side, width, height } }) => [
    { id: 'in', way: 'in', at: upon(height, -LONG / 2), width },
    { id: 'out', way: 'out', at: upon(height, LONG / 2), width },
    { id: 'side', way: 'out', at: upon(height, OUT - LONG / 2, handOf(side) * portOf(width), (handOf(side) * Math.PI) / 2), width },
  ],
  // At its screen.
  stands: ({ set: { side, width } }) => [{ x: HOOD.from + 0.16 - LONG / 2, y: -handOf(side) * (edgeOf(width) + 0.42), yaw: (handOf(side) * Math.PI) / 2 }],
  runs: {
    start: ({ set: { side, width } }) => ({ rides: [], ran: [0, 0], seen: [], out: '', paddle: resting(handOf(side) * parkOf(width)), strips: hanging(), line: null, passed: 0, turned: 0, last: '', shot: -1, moving: false, full: false, refused: '' }),
    step(now) {
      const { m, it } = now, way = lane(it), o = outOf(now);
      Object.assign(m, sweep(now, m.paddle, m.rides, riding(now, m.rides), m.out, o));
      fill(now, m.strips, m.rides, it.set, handOf(it.set.side));
      const goods = riding(now, m.rides);
      // One goes past the line when the way behind is free, and one that is turned down keeps its distance.
      const next = m.rides.find((r) => isBefore(r, goods.get(r.good)!)), may = next && m.seen.includes(next.good) && !m.out && isHome(m.paddle, o) ? next.good : '';
      if (may && goods.get(may)!.done.includes('rejected')) m.out = may;
      const last = m.rides[m.rides.findIndex((r) => r.good === m.out) - 1], stops = last ? Math.min(OUT, last.s - apart(goods.get(last.good)!, last)) : OUT;
      const before = m.rides.map((r) => ({ r, s: r.s }));
      const ran = carry(now, m.rides, { way, ends: ENDS }, it.set.speed * now.dt, (r, good) => (r.good === m.out ? Math.max(HOLD, stops + halfOf(good, r)) : r.good === may || !isBefore(r, good) ? Infinity : HOLD));
      m.ran = m.ran.map((v, i) => (v + ran[i]) % 1000);
      m.moving = m.paddle.t < 1 || m.paddle.pushes || !before.length || before.some(({ r, s }) => r.s > s);
      const left = riding(now, m.rides);
      look({ m, it, time: now.time, chance: () => now.chance() }, left);
      m.line = lineOver(m.rides, left);
      m.refused = refused(now, why(it));
    },
    room: (now, _port, good) => roomTo(now, now.m.rides, lane(now.it), HOLD, good, why(now.it)),
    enter: (now, good, _port, over) => join(now.m.rides, lane(now.it), good, over),
    lay: () => null,
    frees: () => false,
    says(m) {
      const { rides, seen, moving, full, refused: no } = m;
      if (no) return { state: 'blocked', text: no, wrong: true };
      if (full) return { state: 'blocked', text: 'The side is full' };
      if (turnsDown(m)) return { state: 'works', text: 'Turns a part down' };
      if (!rides.length) return { state: 'waits', text: 'Waits for a part' };
      if (!moving) return { state: 'blocked', text: 'Parts wait at the end' };
      return { state: 'works', text: rides.some((r) => !seen.includes(r.good)) ? 'Checks a part' : 'Runs' };
    },
    adapt(now) {
      const { m } = now;
      for (const good of now.goods()) if (!m.rides.some((r) => r.good === good.id)) now.drop(good);
      keep(now, m.rides, lane(now.it), { port: 'out' });
      m.paddle = resting(homeOf(outOf(now)));
    },
  },
};
