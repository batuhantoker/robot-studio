/** A light curtain: two posts with light between them, which know when someone or something stands in it. */
import type { Vec3 } from '../../math/linear/vec';
import { across, flat, into, out, upon } from '../frames';
import { typeOf } from '../goods';
import type { Kind, Solid } from '../kind';
import type { Layout, Placed } from '../layout';
import type { Now } from '../run/behaviour';
import type { Pose, Spot } from '../types';
import { type Span, within } from './parts/strip';
import { nameOf } from './parts/who';

export interface CurtainSet extends Record<string, number | string> {
  width: number;
  /** Of its posts (m). */
  height: string;
  low: number;
}

export interface CurtainMemory {
  /** Who and what is in the light, by name. */
  met: string[];
  /** How often someone or something has come into it. */
  times: number;
  /** How far each beam gets from the post on the right (m), the lowest first. */
  reach: number[];
}

/** A post: through the way, along the light, the lamp on top of it, and how far its foot reaches (m). */
export const COLUMN = { deep: 0.081, wide: 0.1016, lamp: 0.07, foot: 0.0975 };
/** What a fence leaves open: air round it, and a way for people unless its light starts so high that a belt is under it (m). */
const AIR = 0.03, WAY = 2.3, BELT = 0.5;
/** From one beam to the next, and from the middle of one to its edge (m). */
export const APART = 0.05;
const EDGE = 0.005;

/** Between which heights there is light. */
export function lightOf({ height, low }: CurtainSet): [low: number, high: number] {
  const from = Math.min(low, Number(height) - 0.3);
  return [from, from + APART * Math.floor((Number(height) - 0.1 - from) / APART + 1e-6)];
}

function beamsOf(set: CurtainSet): number[] {
  const [low, high] = lightOf(set);
  return Array.from({ length: Math.round((high - low) / APART) }, (_, i) => low + (i + 0.5) * APART);
}

type Me = Now<CurtainSet, CurtainMemory>;
/** What is in the light along the line between its posts, and from which height to which. */
type Cut = readonly [key: string, name: string, span: Span, low: number, high: number];

const lineOf = ({ at, it: { set: { width } } }: Me): Spot => out(at, flat(0, -width / 2, Math.PI / 2));

/** Where a box is in the light, if it is. */
function cutOf(now: Me, key: string, name: string, { x, y, z, yaw }: Pose, [long, wide, tall]: Vec3): Cut[] {
  const { width } = now.it.set, { x: dx, y: dy } = into(now.at, flat(x, y)), r = (long + wide) / 2;
  if (Math.abs(dx) >= r + EDGE || Math.abs(dy) >= r + width / 2) return [];
  const span = within(lineOf(now), EDGE, { x, y, yaw }, long, wide);
  return span ? [[key, name, span, z, z + tall]] : [];
}

/** The light from its post on the right, what stands in it, whose goods may be in it, and where from here those on an item are: that stays so as long as nobody changes the stage. */
interface Still {
  line: Spot;
  beams: readonly number[];
  cuts: readonly Cut[];
  near: readonly string[];
  from: Map<string, ReturnType<typeof across>>;
}

/** How far goods stick out over what they are on, and all of a truck lies round its middle (m). */
const FAR = 3;
const kept = new WeakMap<Layout, Map<string, Still>>();

const isNear = ({ at, it: { set: { width } } }: Me, x: number, y: number, r: number): boolean => Math.hypot(x - at.x, y - at.y) < width / 2 + r + FAR;

function stillOf(now: Me): Still {
  const { layout } = now.around, all = kept.get(layout) ?? new Map<string, Still>(), was = all.get(now.id);
  if (was) return was;
  const others = [...layout.items].filter(([id, { kind }]) => id !== now.id && kind.group !== 'people');
  const still: Still = {
    line: lineOf(now),
    beams: beamsOf(now.it.set),
    cuts: others.flatMap(([id, { solids }]) => solids.flatMap((s) => (s.mark ? [] : cutOf(now, id, nameOf(layout, id), s.at, s.size)))),
    from: new Map(),
    near: ['', ...others.filter(([, { solids }]) => solids.some(({ at, size: [l, w] }) => isNear(now, at.x, at.y, Math.hypot(l, w) / 2))).map(([id]) => id)],
  };
  kept.set(layout, all.set(now.id, still));
  return still;
}

function seenOn({ at }: Me, { from }: Still, { item }: Placed): ReturnType<typeof across> {
  const its = from.get(item.id) ?? across(item.at, at);
  from.set(item.id, its);
  return its;
}

/** Look what is in the light, and how far each beam gets. What someone in it carries counts with them. */
function look(now: Me): void {
  const { m, it: { set: { width } }, at, around, around: { layout } } = now, still = stillOf(now), { line, beams, cuts, near } = still, met = new Map<string, string>(), reach = beams.map(() => width), whose = new Set<string>();
  const cut = (...[key, name, span, low, high]: Cut) => {
    if (span[1] <= 0 || span[0] >= width) return;
    beams.forEach((z, i) => {
      if (z < low || z > high) return;
      reach[i] = Math.min(reach[i], Math.max(0, span[0]));
      if (!met.has(key)) met.set(key, name);
    });
  };
  for (const { id: who, part, x, y, r } of around.bodies()) {
    const isHere = isNear(now, x, y, r);
    // A robot reaches further than what it stands on.
    if (isHere || !layout.items.has(who)) whose.add(who);
    if (!isHere) continue;
    if (part !== undefined) {
      if (!part) for (const s of around.solids(who)) for (const c of cutOf(now, who, nameOf(layout, who), s.at, s.size)) cut(...c);
      continue;
    }
    const p = into(line, flat(x, y)), half = Math.sqrt(Math.max(0, r * r - p.y * p.y)), tall = layout.items.get(who)?.solids.find((s) => s.moves)?.size[2];
    if (half) cut(who, nameOf(layout, who), [p.x - half, p.x + half], 0, tall ?? Infinity);
  }
  for (const c of cuts) cut(...c);
  for (const id of [...near, ...whose]) {
    const goods = around.on(id), there = goods.length ? layout.items.get(id) : undefined, seen = there && seenOn(now, still, there);
    for (const good of goods) {
      const { at: p, size: [long, wide] } = good, r = (long + wide) / 2 + EDGE;
      // What a robot holds or lies on the bare floor has its place on the stage itself.
      if (seen ? Math.abs(seen(p).x) > r : Math.hypot(p.x - at.x, p.y - at.y) > 1.5 * (r + width / 2)) continue;
      for (const c of cutOf(now, met.has(id) ? id : good.id, typeOf(good.what).label, around.where(good), good.size)) cut(...c);
    }
  }
  if (met.size && !m.met.length) m.times++;
  m.met = [...met.values()];
  m.reach = reach;
}

export const curtain: Kind<CurtainSet, CurtainMemory> = {
  id: 'curtain',
  group: 'building',
  label: 'Light curtain',
  hint: 'Opens a fence, and says who or what is between its posts',
  fields: {
    width: { type: 'number', label: 'Width', hint: 'Between its posts', min: 0.6, max: 8, step: 0.1, start: 1.5, unit: 'm' },
    height: { type: 'choice', label: 'Height', options: [['0.985', '1.0 m'], ['1.185', '1.2 m'], ['1.411', '1.4 m'], ['1.711', '1.7 m'], ['2.011', '2.0 m']], start: '1.185' },
    low: { type: 'number', label: 'Light starts at', hint: 'Above the floor, or above a belt between its posts', min: 0.1, max: 1.3, step: 0.05, start: 0.2, unit: 'm' },
  },
  solids: ({ set: { width, height } }) => [-1, 1].map((s): Solid => ({
    part: 'post', shape: 'box', at: upon(0, 0, (s * (width + COLUMN.wide)) / 2), size: [COLUMN.deep, COLUMN.wide, Number(height) + COLUMN.lamp],
  })),
  opens: ({ set: { width, height, low } }) => [{
    part: 'gap', shape: 'box', at: upon(0), size: [2 * COLUMN.foot, width + COLUMN.wide + 2 * (COLUMN.foot + AIR), low > BELT ? Number(height) + COLUMN.lamp + AIR : WAY],
  }],
  grips: ({ set: { width } }) => [1, -1].map((s, i) => ({ field: 'width', per: 1, at: flat(0, s * (width / 2 + COLUMN.wide), (s * Math.PI) / 2), across: 1 - i })),
  runs: {
    start: ({ set }) => ({ met: [], times: 0, reach: beamsOf(set).map(() => set.width) }),
    step: look,
    says({ met, times }) {
      if (met.length) return { state: 'blocked', text: met.length > 1 ? `${met.length} are in the light` : `${met[0]} is in the light` };
      return { state: 'works', text: times ? `Clear, crossed ${times === 1 ? 'once' : `${times} times`}` : 'Clear' };
    },
    adapt: ({ m, it: { set } }) => void (m.reach = beamsOf(set).map(() => set.width)),
  },
};
