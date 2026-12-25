/** Where on the stage something can be pulled or added at what is picked. */
import type { Handle } from '../../../app/site/edit/now';
import type { Vec3 } from '../../../core/math/linear/vec';
import { type End, freeEnds } from '../../../core/site/edit/landing/ends';
import { handles } from '../../../core/site/edit/moves/grow';
import { heldOf } from '../../../core/site/edit/moves/together';
import { mayTurn } from '../../../core/site/edit/moves/turn';
import type { Robots } from '../../../core/site/edit/place';
import { round } from '../../../core/site/edit/snap/foot';
import { flat, out } from '../../../core/site/frames';
import type { Layout } from '../../../core/site/layout';
import type { Pose, Spot } from '../../../core/site/types';

export interface Dot {
  /** The same as long as it is the same one, wherever that is. */
  key: string;
  handle: Handle;
  at: Vec3;
  /** A point a little further the way it is pulled. */
  toward?: Vec3;
  title: string;
}

/** A free end, and a point a little further that way. */
export interface Open {
  end: End;
  at: Vec3;
  toward: Vec3;
}

/** Far enough to tell a direction on the screen (m). */
const ON = 0.3;
/** The same air as between a thing and the line round it (m). */
const AIR = 0.06;

const ahead = (at: Pose, by: number): Vec3 => { const p = out(at, flat(by)); return [p.x, p.y, at.z]; };
const on = (at: Spot, x: number, y: number): Vec3 => { const p = out(at, flat(x, y)); return [p.x, p.y, 0]; };

/** Ends that are free, corners, and the middles of sides, of a single thing. */
export function dotsOn(layout: Layout, picked: readonly string[]): Dot[] {
  const [id] = picked, thing = layout.items.get(id);
  if (picked.length !== 1 || !thing) return [];
  const { item: { at }, kind, it: { path } } = thing, closed = path.length > 3 && path[0][0] === path[path.length - 1][0] && path[0][1] === path[path.length - 1][1];
  const ends = handles(layout, id).map(({ grip, at: p }): Dot => ({ key: `end ${grip}`, handle: { by: 'end', id, grip }, at: [p.x, p.y, p.z], toward: ahead(p, ON), title: 'Drag to make it longer or shorter' }));
  if (!kind.path) return ends;
  const corners = (closed ? path.slice(0, -1) : path).map(([x, y], i): Dot => ({ key: `corner ${i}`, handle: { by: 'corner', id, i }, at: on(at, x, y), title: 'Drag to move this corner' }));
  const sides = path.slice(1).map(([x, y], after): Dot => ({ key: `side ${after}`, handle: { by: 'side', id, after }, at: on(at, (path[after][0] + x) / 2, (path[after][1] + y) / 2), title: 'Drag to add a corner' }));
  return [...ends, ...sides, ...corners];
}

/** The corners of the line round all that is picked, where one of them carries the knob that turns it; none for what may not turn. */
export function knobOn(layout: Layout, picked: readonly string[], robots: Robots): Vec3[] {
  const held = mayTurn(layout, picked) ? heldOf(layout, picked, robots) : [], foot = held.length ? round(held[0].at.yaw, held.flatMap((h) => h.feet)) : null;
  if (!foot) return [];
  const [l, w] = foot.half.map((v) => v + AIR);
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => on(foot.at, i * l, j * w));
}

/** Where a line can go on from a single thing, or something can come before it. */
export const opensOn = (layout: Layout, picked: readonly string[]): Open[] =>
  picked.length !== 1 ? [] : freeEnds(layout, picked[0]).map((end) => ({ end, at: [end.at.x, end.at.y, end.at.z], toward: ahead(end.at, end.way === 'out' ? ON : -ON) }));
