/** A light curtain: two posts with light between them, which know when someone or something stands in it. */
import type { Vec3 } from '../../math/linear/vec';
import { flat, into, out, upon } from '../frames';
import { typeOf } from '../goods';
import type { Kind, Solid } from '../kind';
import type { Now } from '../run/behaviour';
import type { Pose } from '../types';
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

/** Look what is in the light, and how far each beam gets. What someone in it carries counts with them. */
function look({ id, m, it: { set }, at, around }: Now<CurtainSet, CurtainMemory>): void {
  const { width } = set, beams = beamsOf(set), line = out(at, flat(0, -width / 2, Math.PI / 2)), met = new Map<string, string>(), reach = beams.map(() => width);
  const cos = Math.cos(at.yaw), sin = Math.sin(at.yaw);
  const cut = (key: string, name: string, span: Span | null, low: number, high: number) => {
    if (!span || span[1] <= 0 || span[0] >= width) return;
    beams.forEach((z, i) => {
      if (z < low || z > high) return;
      reach[i] = Math.min(reach[i], Math.max(0, span[0]));
      if (!met.has(key)) met.set(key, name);
    });
  };
  const box = (key: string, name: string, { x, y, z, yaw }: Pose, [long, wide, tall]: Vec3) => {
    const dx = x - at.x, dy = y - at.y, r = (long + wide) / 2;
    if (Math.abs(cos * dx + sin * dy) < r + EDGE && Math.abs(cos * dy - sin * dx) < r + width / 2) cut(key, name, within(line, EDGE, { x, y, yaw }, long, wide), z, z + tall);
  };
  for (const { id: who, part, x, y, r } of around.bodies()) {
    if (part !== undefined) {
      if (!part) for (const s of around.solids(who)) box(who, nameOf(around.layout, who), s.at, s.size);
      continue;
    }
    const p = into(line, flat(x, y)), half = Math.sqrt(Math.max(0, r * r - p.y * p.y)), tall = around.layout.items.get(who)?.solids.find((s) => s.moves)?.size[2];
    if (half) cut(who, nameOf(around.layout, who), [p.x - half, p.x + half], 0, tall ?? Infinity);
  }
  for (const [other, { kind, solids }] of around.layout.items) {
    if (other !== id && kind.group !== 'people') for (const s of solids) if (!s.mark) box(other, nameOf(around.layout, other), s.at, s.size);
  }
  for (const good of around.allGoods()) box([good.on, good.by].find((k) => k && met.has(k)) ?? good.id, typeOf(good.what).label, around.where(good), good.size);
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
