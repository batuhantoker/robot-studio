/** Panels come on hangers, one after the other, to where a robot takes them; it goes on when it is told to. Behind the strips of its box new ones are hung on, so that nobody sees it. */
import { flat, upon } from '../../frames';
import type { Kind, Solid } from '../../kind';
import { partOf } from '../../products/all';
import { BRINGS, PRODUCT } from '../fields';
import { broughtBy, calledFor, type Brings } from './sets';
import { BEND, LOOP, hungAs, hungAt, pitchOf } from './track';

export type HangerSet = Brings & { length: number; speed: number };

export interface Hangers {
  /** The hanger at the front, or the next to get there, counted from the first on; how far it still has to go (m), and how fast they all go (m/s). */
  n: number;
  rest: number;
  v: number;
  /** The next one that a panel is hung on, and which one each panel is on, by its id. */
  next: number;
  on: Record<string, number>;
}

/** What it takes to go on (m/s²), and what sums of metres may be off. */
const STARTS = 0.3, TINY = 1e-6;
/** Its box, the kerb around it, and its posts: how far apart at the most, and how thick (m). */
export const BOX = { wide: 2.6, high: 3.3 };
export const KERB = { out: 0.4, high: 0.12 };
export const POST = { apart: 3, wide: 0.14 };
/** Where panels go by at the least, from the floor up and from the one at the front back (m). */
const PASS = { low: 0.65, high: 2.35, wide: 2.4, from: 0.42 };

export interface Line {
  panels: readonly string[];
  /** From one hanger to the next, how long the box is, and where along the loop panels are hung on and taken off in there (m). */
  pitch: number;
  box: number;
  end: number;
  /** Where they go by, from the floor up (m). */
  low: number;
  high: number;
  wide: number;
}

const kept = new WeakMap<HangerSet, Line>();

export function lineOf(set: HangerSet): Line {
  const was = kept.get(set);
  if (was) return was;
  const panels = broughtBy(set), pitch = pitchOf(panels), hung = panels.map(hungAs), is = {
    panels, pitch, box: pitch, end: BEND + set.length - LOOP.r + pitch / 2,
    low: Math.min(PASS.low, ...hung.map((h) => h.low)), high: Math.max(PASS.high, ...hung.map((h) => h.high)), wide: Math.max(PASS.wide, ...hung.map((h) => 2 * (LOOP.r + Math.max(h.in, h.out)))),
  };
  kept.set(set, is);
  return is;
}

/** How far past the front a hanger is, below 0 before it. */
export const placeOf = ({ n, rest }: Pick<Hangers, 'n' | 'rest'>, k: number, pitch: number): number => (n - k) * pitch - rest;

/** Its posts, in the middle of the loop: how far behind the front each is. */
export function postsOf(length: number): number[] {
  const far = length - LOOP.r, n = Math.max(1, Math.ceil(far / POST.apart));
  return Array.from({ length: n }, (_, i) => LOOP.r + (far * i) / n);
}

export const hangers: Kind<HangerSet, Hangers> = {
  id: 'hangers',
  group: 'belts',
  label: 'Overhead conveyor',
  hint: 'Brings a robot pieces for what a line builds',
  fields: {
    product: PRODUCT,
    brings: BRINGS,
    length: { type: 'number', label: 'Length', min: 2.5, max: 30, step: 0.1, start: 5, unit: 'm' },
    speed: { type: 'number', label: 'Speed', min: 0.1, max: 1, step: 0.05, start: 0.5, unit: 'm/s' },
  },
  names: calledFor,
  solids({ set }) {
    const { length } = set, { box, ...pass } = lineOf(set), wide = 2 * (LOOP.r + KERB.out), solid = (part: string, from: number, to: number, w: number, low: number, high: number): Solid => ({ part, shape: 'box', at: upon(low, -(from + to) / 2), size: [to - from, w, high - low] });
    return [
      solid('kerb', -KERB.out, length, wide, 0, KERB.high),
      solid('hangers', PASS.from, length, pass.wide, pass.low, pass.high),
      solid('rail', -0.06, length, 2 * LOOP.r + 0.12, LOOP.rail - 0.1, LOOP.rail + 0.2),
      ...postsOf(length).map((x) => solid('post', x - POST.wide / 2, x + POST.wide / 2, POST.wide, 0, LOOP.rail)),
      solid('box', length, length + box, BOX.wide, 0, BOX.high),
    ];
  },
  opens({ set }) {
    const long = set.length - LOOP.r + lineOf(set).box;
    return [{ part: 'gap', shape: 'box', at: upon(0, -LOOP.r - long / 2), size: [long, BOX.wide + 0.1, BOX.high + 0.05] }];
  },
  grips: ({ set }) => [{ field: 'length', per: 1, at: flat(-set.length - lineOf(set).box, 0, Math.PI), across: 1 }, { field: 'length', per: 1, at: flat(KERB.out), across: 0 }],
  nests: ({ set }, { what }) => lineOf(set).panels.filter((is) => is === what).map((is) => hungAt(is, 0)),
  brings: ({ set }) => lineOf(set).panels.map((what) => ({ what, at: hungAt(what, 0) })),
  stock({ set }) {
    const { panels, pitch, end } = lineOf(set);
    return Array.from({ length: Math.floor(end / pitch) + 1 }, (_, k) => ({ what: panels[k % panels.length], at: hungAt(panels[k % panels.length], -k * pitch) }));
  },
  runs: {
    start: () => ({ n: 0, rest: 0, v: 0, next: 0, on: {} }),
    step(now) {
      const { m, dt, it: { set } } = now, { panels, pitch, end } = lineOf(set), goods = now.goods(), there = new Set(goods.map((g) => g.id));
      if (m.rest) {
        m.v = Math.min(m.v + STARTS * dt, set.speed, Math.sqrt(2 * STARTS * m.rest));
        m.rest -= Math.min(m.v * dt, m.rest);
        if (m.rest < TINY) [m.rest, m.v] = [0, 0];
      }
      for (const id of Object.keys(m.on)) if (!there.has(id)) delete m.on[id];
      for (const good of goods) {
        const s = placeOf(m, m.on[good.id], pitch);
        if (s > end) now.drop(good);
        else good.at = hungAt(good.what, s);
      }
      for (; placeOf(m, m.next, pitch) >= -end; m.next++) {
        const what = panels[m.next % panels.length];
        m.on[now.make(what, hungAt(what, placeOf(m, m.next, pitch))).id] = m.next;
      }
    },
    says({ n, rest, on }, { set }) {
      const { panels } = lineOf(set), { label } = partOf(panels[n % panels.length]);
      if (rest) return { state: 'works', text: `${label} is coming` };
      return { state: 'waits', text: Object.values(on).includes(n) ? `${label} is ready` : 'Waits to go on' };
    },
    frees: ({ m }, good) => !m.rest && m.on[good.id] === m.n,
    // Only back onto the hanger that it was taken from.
    lay(now, { what }) {
      const { m } = now, { panels } = lineOf(now.it.set);
      return m.rest || now.goods().some((g) => m.on[g.id] === m.n) || panels[m.n % panels.length] !== what ? null : hungAt(what, 0);
    },
    laid({ m, it: { set } }, good) {
      const { pitch } = lineOf(set), isAt = (k: number) => { const { x, y } = hungAt(good.what, placeOf(m, k, pitch)); return Math.hypot(x - good.at.x, y - good.at.y) < TINY; };
      let k = m.n;
      while (k < m.next && !isAt(k)) k++;
      m.on[good.id] = k;
      m.next = Math.max(m.next, k + 1);
    },
    orders: ({ rest }) => (rest ? [] : [{ id: 'next', label: 'Next piece' }]),
    told({ m, it: { set } }, order) {
      if (order === 'next' && !m.rest) [m.n, m.rest] = [m.n + 1, lineOf(set).pitch];
    },
  },
};
