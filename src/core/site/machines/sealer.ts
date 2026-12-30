/** A carton sealer in a line: it sets itself to each carton, side belts pull it through, and its heads close it above and below with tape. */
import { DEEP, FIELDS, SIDE } from '../belts/belt';
import { type Ride, type Way, join, keep, straight } from '../belts/parts/ride';
import { turned, upon } from '../frames';
import { type Good, wordsOf } from '../goods';
import type { Kind, Made, Solid } from '../kind';
import { GOODS } from '../loose/ready';
import { isNarrow } from '../loose/taken';
import { capital } from '../products/words';
import type { Now } from '../run/behaviour';
import { BEGUN } from './cnc/tended';
import { type Lies, aGood, refused, roomTo } from './inline/entry';
import { across, carry, halfOf, riding, toward } from './inline/row';
import { APPLY, BASE, BELTS, CUT, ENDS, FREE, GATE, LONG, MAST, PAST, SKI, TAPE, WIDEST, halfOf as frameOf, isCarton, isTaped, settingFor } from './sealer/size';

export interface SealerSet extends Record<string, number> {
  width: number;
  height: number;
  speed: number;
}

export interface SealerMemory {
  rides: Ride[];
  /** How far the rollers before the head, the side belts, and the rollers behind it have run (m). */
  ran: number[];
  /** How high over the bed the head stands, and how far apart the side belts are (m). */
  head: number;
  apart: number;
  /** 1 with the gate up, which holds what waits before it. */
  gate: number;
  /** The last good that was let in under the head, and from where to where along the way it reaches; `begun` while its flaps and its tape are drawn by the machine. */
  under: string;
  load: { back: number; front: number; begun: boolean } | null;
  /** How much tape it has used (m). */
  used: number;
  moving: boolean;
  /** For the user: what it does with the one under the head, and why it doesn't take the next one. */
  doing: string;
  refused: string;
}

/** How fast head and side belts set themselves (m/s), and how long the gate takes (s). */
const SETS = 0.2, DROPS = 0.25;
/** Goods hang over the frame by so much at most when they come in (m). */
const HANGS = 0.05;

const lane = ({ set: { height } }: Made<SealerSet>): Way => straight(LONG, height);

const why = ({ set: { width } }: Made<SealerSet>) => (good: Good, lies: Lies): string => {
  const what = capital(aGood(good));
  if (isNarrow(good.size)) return `${capital(wordsOf(good.what).many)} are too small for rollers`;
  if (across(good, lies) > WIDEST) return `${what} that lies crosswise is too wide`;
  return Math.abs(lies.side) + across(good, lies) / 2 > frameOf(width) + HANGS ? `${what} hangs too far over the edge` : '';
};

/** Slanting rollers bring a good to the middle, and straight, on its way to the gate: it had `rest` metres to go there, and went `by`. */
function centre(r: Ride, rest: number, by: number): void {
  const share = rest > by ? by / rest : 1;
  r.side -= share * r.side;
  r.turn = turned(r.turn - (share * turned(4 * r.turn)) / 4);
}

/** Lets the next good in once the one before is out of the way, and the head and the belts are set to it. */
function letIn({ m, dt }: Now<SealerSet, SealerMemory>, goods: ReadonlyMap<string, Good>): void {
  const i = m.rides.findIndex((r) => r.good === m.under), last = m.rides[i], next = m.rides[i + 1];
  const back = last ? last.s - halfOf(goods.get(last.good)!, last) : Infinity;
  m.doing = '';
  if (next) {
    const good = goods.get(next.good)!, to = settingFor(good, next.turn), set = m.head === to.head && Math.abs(m.apart - to.apart) < 1e-3;
    if (set && back > FREE) m.under = next.good;
    else if (!set && back > PAST) {
      [m.head, m.apart] = [toward(m.head, to.head, SETS * dt), toward(m.apart, to.apart, SETS * dt)];
      m.doing = `Sets itself to ${aGood(good)}`;
    }
  }
  m.gate = toward(m.gate, Number(back > GATE && m.under !== next?.good), dt / DROPS);
}

/** What the heads do to the good that is under them. */
function tape({ m }: Now<SealerSet, SealerMemory>, goods: ReadonlyMap<string, Good>, ran: number): void {
  const r = m.rides.find((o) => o.good === m.under), good = r && goods.get(r.good);
  m.load = null;
  if (!r || !good) return;
  const back = r.s - halfOf(good, r), front = r.s + halfOf(good, r), taped = isTaped(good, r.turn), fresh = taped && !good.done.includes('sealed');
  if (fresh && front > SKI[0] && !good.done.includes(BEGUN)) good.done.push(BEGUN);
  if (taped && front > APPLY && back < APPLY) m.used = (m.used + ran) % 1000;
  if (fresh && back > CUT) good.done = [...good.done.filter((d) => d !== BEGUN), 'sealed'];
  m.load = { back, front, begun: good.done.includes(BEGUN) };
  if (front > GATE && back < CUT) m.doing = `${taped ? 'Tapes' : 'Lets'} ${aGood(good)}${taped ? '' : ' through'}`;
}

function solids({ set: { width, height } }: Made<SealerSet>, m: Pick<SealerMemory, 'head' | 'apart'> = START): Solid[] {
  const half = frameOf(width), low = Math.max(BASE.least, height - BASE.deep), top = height + m.head, at = (s: number) => s - LONG / 2, mid = (from: number, to: number) => at((from + to) / 2);
  const box = (part: string, x: number, y: number, z: number, size: Solid['size'], moves?: true): Solid => ({ part, shape: 'box', at: upon(z, x, y), size, ...(moves && { moves }) });
  return [
    box('rollers', 0, 0, height - DEEP, [LONG, width + 2 * SIDE, DEEP]),
    box('base', mid(BASE.from, BASE.to), 0, low, [BASE.to - BASE.from, 2 * half, height - 0.03 - low]),
    ...[BASE.from + 0.05, BASE.to - 0.05].map((s) => box('leg', at(s), 0, 0, [0.07, 2 * half, low])),
    ...[-1, 1].map((y) => box('mast', at(MAST.at), y * (half + MAST.wide / 2), height - 0.2, [MAST.long, MAST.wide, MAST.high + 0.2])),
    box('switch', at(BASE.from + 0.09), -half - 0.045, height - 0.21, [0.14, 0.09, 0.2]),
    ...[-1, 1].map((y) => box('side belt', mid(BELTS.from, BELTS.to), y * (m.apart / 2 + BELTS.thick / 2), height + BELTS.low, [BELTS.to - BELTS.from, BELTS.thick, BELTS.high + 0.1], true)),
    box('bridge', at(MAST.at), 0, top + 0.2, [0.07, 2 * half, 0.08], true),
    box('head', mid(SKI[0], CUT + 0.1), 0, top + 0.012, [CUT + 0.1 - SKI[0], 0.15, 0.3], true),
    box('tape', at(MAST.at), 0, top + 0.31, [2 * TAPE.r, 0.09, 2 * TAPE.r], true),
  ];
}

/** Set to the usual carton. */
const START = { head: GOODS.carton.size[2], apart: GOODS.carton.size[1] };

export const sealer: Kind<SealerSet, SealerMemory> = {
  id: 'sealer',
  group: 'machines',
  label: 'Carton sealer',
  hint: 'Tapes cartons shut as they pass',
  fields: { width: FIELDS.width, height: FIELDS.height, speed: FIELDS.speed },
  takes: ['carton', 'box'],
  carries: isCarton,
  solids,
  ports: ({ set: { width, height } }) => [{ id: 'in', way: 'in', at: upon(height, -LONG / 2), width }, { id: 'out', way: 'out', at: upon(height, LONG / 2), width }],
  runs: {
    start: () => ({ rides: [], ran: [0, 0, 0], ...START, gate: 1, under: '', load: null, used: 0, moving: false, doing: '', refused: '' }),
    step(now) {
      const { m, it } = now, goods = riding(now, m.rides), way = lane(it), was = m.gate;
      letIn(now, goods);
      const waits = m.rides.slice(m.rides.findIndex((r) => r.good === m.under) + 1), before = m.rides.map((r) => ({ r, s: r.s, rest: GATE - halfOf(goods.get(r.good)!, r) - r.s }));
      const ran = carry(now, m.rides, { way, ends: ENDS }, it.set.speed * now.dt, (r, good) => {
        const held = waits.includes(r) || (r.good === m.under && m.gate > 0 && r.s + halfOf(good, r) <= GATE + 1e-9);
        return held ? GATE : Infinity;
      });
      for (const { r, s, rest } of before) if (rest > 0) {
        centre(r, rest, r.s - s);
        Object.assign(goods.get(r.good)!.at, { x: r.s - LONG / 2, y: r.side, yaw: r.turn });
      }
      tape(now, goods, ran[1]);
      m.ran = m.ran.map((v, i) => (v + ran[i]) % 1000);
      m.moving = m.gate !== was || !before.length || before.some(({ r, s }) => r.s > s);
      m.refused = refused(now, why(it));
    },
    room: (now, _port, good) => roomTo(now, now.m.rides, lane(now.it), GATE, good, why(now.it)),
    enter: (now, good, _port, over) => join(now.m.rides, lane(now.it), good, over),
    lay: () => null,
    frees: () => false,
    says({ rides, moving, doing, refused: no }) {
      if (no) return { state: 'blocked', text: no, wrong: true };
      if (!rides.length) return { state: 'waits', text: 'Waits for a carton' };
      if (doing.startsWith('Sets')) return { state: 'works', text: doing };
      return moving ? { state: 'works', text: doing || 'Runs' } : { state: 'blocked', text: 'Parts wait at the end' };
    },
    adapt: (now) => keep(now, now.m.rides, lane(now.it), { port: 'out' }),
  },
};
