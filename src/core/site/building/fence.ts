/** A safety fence round a robot or a machine. Its door opens for whoever comes to it, and it is open where something goes through. */
import { flat, into, out } from '../frames';
import { typeOf } from '../goods';
import type { Kind, Made, Solid } from '../kind';
import type { Now } from '../run/behaviour';
import { overlap } from '../solids';
import { type Door, leafOf } from './parts/fence-door';
import { type FencePlan, type FenceSet, planFence } from './parts/fence-plan';
import { corners, isClosed } from './parts/sides';
import { nameOf } from './parts/who';

export interface FenceMemory {
  /** How far the door is open, from 0 to 1. */
  open: number;
  /** Told to stay open. */
  stays: boolean;
  /** Seconds it stays open yet, and for whom that is. */
  wait: number;
  who: string;
  /** Who or what the leaf would run into; '' while nothing is in its way. */
  held: string;
  /** Where everyone before the door was a moment ago, seen from its post. */
  seen: Record<string, [along: number, off: number]>;
}

/** How long the leaf takes from end to end, and how long it stands open after the last one (s). */
const SLIDE = 1.2, STAY = 2;
/** So long before they get there it opens for those who come (s), whom it sees from this far; and how near they wait who want through (m, from the door to where they begin). Slower than this they stand still (m/s). */
const AHEAD = 1.5, SEES = 2.6, WAITS = 0.45, STILL = 0.1;

const plans = new WeakMap<Made<FenceSet>, FencePlan>();
/** Worked out once for as long as the site stays as it is. */
export function planOf(it: Made<FenceSet>): FencePlan {
  if (!plans.has(it)) plans.set(it, planFence(it));
  return plans.get(it)!;
}

/** Who wants through the door: people whose course leads into it, who stand at it or are in it. Robots have to ask, or an arm would open the door of its own cell, and trucks are too wide for it. */
function comer({ m, at, dt, around }: Now<FenceSet, FenceMemory>, door: Door): string {
  const here = out(at, door.at), was = m.seen;
  let who = '';
  m.seen = {};
  for (const { id, part, x, y, r } of around.bodies()) {
    const p = into(here, flat(x, y)), off = Math.abs(p.y) - r, before = was[id];
    if (part !== undefined || around.layout.items.get(id)?.kind.group !== 'people' || off > SEES) continue;
    m.seen[id] = [p.x, p.y];
    if (!before) continue;
    const along = (p.x - before[0]) / dt, nearer = (Math.abs(before[1]) - Math.abs(p.y)) / dt, comes = nearer > STILL, stands = !comes && Math.max(Math.abs(along), -nearer) < STILL;
    const soon = comes ? Math.max(0, off) / nearer : 0, there = p.x + along * soon;
    if (there > -r && there < door.bay + r && (off < 0 || (comes && soon < AHEAD) || (stands && off < WAITS))) who ||= id;
  }
  return who;
}

/** Who or what the leaf would touch, or press harder against, on its way from `open` to `next`. */
function inTheWay({ id, at, around }: Now, door: Door, open: number, next: number): string {
  const [from, to] = [open, next].map((o) => {
    const leaf = leafOf(door, o);
    return { ...leaf, at: out(at, leaf.at) };
  });
  const more = (s: Solid) => overlap(s, to) > overlap(s, from) + 1e-9;
  const body = around.bodies().find(({ x, y, r }) => {
    const gap = (leaf: Solid) => {
      const p = into(leaf.at, flat(x, y));
      return Math.hypot(Math.max(0, Math.abs(p.x) - leaf.size[0] / 2), Math.max(0, Math.abs(p.y) - leaf.size[1] / 2));
    };
    return gap(to) < r && gap(to) < gap(from);
  });
  if (body) return nameOf(around.layout, body.id);
  for (const [other, { kind, solids }] of around.layout.items) if (other !== id && kind.group !== 'people' && solids.some(more)) return nameOf(around.layout, other);
  const good = around.allGoods().find((g) => more({ part: '', shape: 'box', at: around.where(g), size: g.size }));
  return good ? typeOf(good.what).label : '';
}

export const fence: Kind<FenceSet, FenceMemory> = {
  id: 'fence',
  group: 'building',
  label: 'Safety fence',
  hint: 'Keeps people away from robots and machines',
  fields: {
    height: { type: 'choice', label: 'Height', options: [['1.4', '1.4 m'], ['2', '2.0 m'], ['2.3', '2.3 m']], start: '2.3' },
    door: { type: 'choice', label: 'Door', options: [['none', 'None'], ['start', 'At the start'], ['middle', 'In the middle'], ['end', 'At the end']], start: 'middle' },
  },
  path: [[-1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]],
  wall: true,
  solids(it, m) {
    const { door, walls } = planOf(it);
    return door ? [...walls, leafOf(door, m?.open ?? 0)] : walls;
  },
  runs: {
    start: () => ({ open: 0, stays: false, wait: 0, who: '', held: '', seen: {} }),
    step(now) {
      const { m, it, dt, around } = now, { door } = planOf(it);
      if (!door) return;
      const who = comer(now, door);
      if (who) [m.wait, m.who] = [STAY, nameOf(around.layout, who)];
      else if (m.open === 1) m.wait = Math.max(0, m.wait - dt);
      const next = Math.min(1, Math.max(0, m.open + (m.stays || m.wait ? dt : -dt) / SLIDE));
      m.held = next === m.open ? '' : inTheWay(now, door, m.open, next);
      if (!m.held) m.open = next;
    },
    says({ open, stays, wait, who, held }, it) {
      const { set: { door }, path, gaps } = it, there = planOf(it).door, opens = stays || wait > 0;
      if (held) return { state: 'blocked', text: `Door: ${held} is in the way` };
      if (there && open === (opens ? 1 : 0)) return opens ? { state: 'waits', text: stays ? 'Door open' : `Door open for ${who}` } : { state: 'works', text: 'Door shut' };
      if (there) return { state: 'waits', text: opens ? 'Door opens' : 'Door shuts' };
      if (door !== 'none') return { state: 'blocked', text: 'No side has room for a door', wrong: true };
      return { state: 'works', text: !isClosed(corners(path)) ? 'Open at its ends' : gaps.length ? 'Open only where something goes through' : 'Closed all round' };
    },
    orders: ({ stays }, it) => (planOf(it).door ? [stays ? { id: 'shut', label: 'Shut the door' } : { id: 'open', label: 'Open the door' }] : []),
    told({ m }, order) {
      m.stays = order === 'open';
      m.wait = 0;
    },
    adapt: ({ m }) => void (m.seen = {}),
  },
};
