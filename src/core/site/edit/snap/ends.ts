/** Ends that come near to each other while something is dragged: which two of them join, and how everything stands for that. */
import { turned } from '../../frames';
import type { Port } from '../../kind';
import { type Joint, type Layout, end, meets } from '../../layout';
import type { Settings } from '../../types';
import { SAME, levelled, partner } from '../lines/level';
import { type Hold, heldAt } from './catches';
import { type Move, carry } from './grid';

export interface End {
  item: string;
  port: Port;
}

export interface Ends {
  /** The free ends of what is taken hold of, and of all the rest. What joins the two is free on both sides. */
  own: End[];
  others: End[];
  /** By its own `end`: what it is joined to until it is pulled away. */
  held: ReadonlyMap<string, Joint>;
  /** The ends of the rest that are joined to each other. */
  taken: End[];
}

export function endsOf(layout: Layout, ids: ReadonlySet<string>): Ends {
  const own: End[] = [], others: End[] = [], held = new Map<string, Joint>(), taken: End[] = [];
  for (const [item, { ports }] of layout.items) for (const port of ports) {
    const mine = ids.has(item), to = partner(layout, item, port.id), free = !to || ids.has(to.item) !== mine;
    if (mine ? free : true) (mine ? own : free ? others : taken).push({ item, port });
    if (to && free && mine) held.set(end(item, port.id), to);
  }
  return { own, others, held, taken };
}

/** Whether something would stand so exactly on a joint of others that it took the place of one of them. */
export const tears = ({ own, taken }: Ends, move: Move): boolean => own.some(({ port }) => {
  const here = { ...port, at: move(port.at) };
  return taken.some((t) => t.port.way !== port.way && meets(here, t.port));
});

/** How near two ends have to come, over the floor and in height (m), and how far off their direction may be (rad). */
export interface Near {
  gap: number;
  step: number;
  turn: number;
  /** Turn a piece round when only another end of it fits. */
  round: boolean;
  /** What it caught on a moment ago, and how much nearer (m) another end has to be. */
  was?: Hold | null;
  stays?: number;
}

export interface Caught {
  move: Move;
  /** What takes over a height for it. */
  sets: ReadonlyMap<string, Settings>;
  hold: Hold & { by: 'end' };
}

/** So much nearer counts (m): what is as near as another is told apart by its id, and stays the one. */
const NEARER = 1e-6;

/** The joint that what is held together makes when it is moved: with the end nearest to one of its own, and turned round only when none fits as it is. */
export function atEnds(layout: Layout, ids: ReadonlySet<string>, ends: Ends, move: Move, near: Near): Caught | null {
  const { own, others, held } = ends, pairs: { a: End; b: End; round: number; far: number }[] = [];
  for (const e of own) {
    const { x, y, z, yaw } = move(e.port.at);
    for (const b of others) {
      const { at, way } = b.port, far = Math.hypot(x - at.x, y - at.y) - (near.stays && heldAt(near.was, at) ? near.stays : 0), round = e.port.way === way ? 1 : 0;
      if (b.port.line !== e.port.line || far > near.gap + SAME || Math.abs(z - at.z) > near.step || Math.abs(turned(yaw - at.yaw + round * Math.PI)) > near.turn + SAME) continue;
      // Two outlets, or two inlets: another end of the piece takes the place.
      for (const a of round ? (near.round ? own.filter((o) => o.port.way !== way) : []) : [e]) {
        const was = held.get(end(a.item, a.port.id));
        if (was?.item !== b.item || was.port !== b.port.id) pairs.push({ a, b, round, far: Math.round(far / NEARER) });
      }
    }
  }
  pairs.sort((p, q) => p.round - q.round || p.far - q.far);
  for (const { a, b } of pairs) {
    const to = carry(a.port.at, b.port.at), sets = tears(ends, to) ? null : levelled(layout, { item: a.item, port: a.port.id, z: b.port.at.z }, ids);
    if (sets) return { move: to, sets, hold: { by: 'end', at: b.port.at, with: b.item } };
  }
  return null;
}
