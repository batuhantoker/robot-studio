/** What the pointer can have in hand, and where that takes it: always worked out from how everything stood when it was taken. */
import type { Vec3 } from '../../../core/math/linear/vec';
import { added } from '../../../core/site/edit/change';
import { facing, landed } from '../../../core/site/edit/landing/where';
import { cornerAdded, cornerTo } from '../../../core/site/edit/moves/corners';
import { dragged } from '../../../core/site/edit/moves/drag';
import { handles, pulled } from '../../../core/site/edit/moves/grow';
import { heldOf } from '../../../core/site/edit/moves/together';
import { turned as turnedBy } from '../../../core/site/edit/moves/turn';
import { type Robots, onFloor } from '../../../core/site/edit/place';
import type { Hold, Reach } from '../../../core/site/edit/snap/catches';
import { round } from '../../../core/site/edit/snap/foot';
import { into, turned } from '../../../core/site/frames';
import type { Kind } from '../../../core/site/kind';
import { type Layout, layout as laidOut } from '../../../core/site/layout';
import type { Settings, Site, Spot } from '../../../core/site/types';
import type { Doing, Handle } from './now';

export interface Ray {
  from: Vec3;
  dir: Vec3;
}

export interface Step {
  site: Site;
  hold: Hold | null;
  says?: string;
  /** What is new, and something to say about it once it is let go. */
  made?: string;
  note?: string;
}

export interface Grasp {
  what: Doing['what'];
  ids: readonly string[];
  kind?: Kind;
  /** How the site is with the pointer here; null where that says nothing. */
  to(ray: Ray, reach: Reach): Step | null;
  /** A quarter turn on, for what isn't there yet. */
  turn?(quarters: number): void;
}

/** So flat a look along the floor doesn't tell where on it something is (sine of its angle). */
const FLAT = 0.04;
/** What is turned goes in these steps, and in the finer ones where nothing is to catch (rad). */
const TURN = Math.PI / 12, FINE = Math.PI / 180;
/** Something new comes from out here, so that it catches like what is dragged there (m). */
const AWAY = 400;

export const onPlane = ({ from: [x, y, z], dir }: Ray, height = 0): { x: number; y: number } | null =>
  -dir[2] < FLAT * Math.hypot(...dir) ? null : onFloor([x, y, z - height], dir);

/** Moved over the floor by the point it was taken at, which stays under the pointer. The first of them goes on the grid. */
export function moving(layout: Layout, ids: readonly string[], robots: Robots, taken: Ray, height: number): Grasp | null {
  const z = onPlane(taken, height) ? height : 0, start = onPlane(taken, z);
  let was: Hold | null | undefined;
  return start && { what: 'move', ids, kind: layout.items.get(ids[0])?.kind, to(ray, reach) {
    const at = onPlane(ray, z), step = at && dragged(layout, ids, { x: at.x - start.x, y: at.y - start.y }, reach, robots, was);
    if (step) was = step.hold;
    return step;
  } };
}

/** Turned about its middle, to steps that count from the stage and not from how it stood. */
export function turning(layout: Layout, ids: readonly string[], robots: Robots, taken: Ray): Grasp | null {
  const held = heldOf(layout, ids, robots), yaw = held[0]?.at.yaw ?? 0, mid = round(yaw, held.flatMap((h) => h.feet))?.at;
  const angle = (ray: Ray) => { const at = onPlane(ray); return at && mid ? Math.atan2(at.y - mid.y, at.x - mid.x) : null; }, start = angle(taken);
  return start === null ? null : { what: 'turn', ids, to(ray, { edges }) {
    const now = angle(ray);
    if (now === null) return null;
    const step = edges ? TURN : FINE, to = Math.round((yaw + turned(now - start)) / step) * step, degrees = Math.round((to * 180) / Math.PI);
    return { site: turnedBy(layout, ids, to - yaw), hold: null, says: `${((degrees % 360) + 360) % 360}°` };
  } };
}

function pulling(layout: Layout, id: string, grip: number, taken: Ray): Grasp | null {
  const at = handles(layout, id).find((h) => h.grip === grip)?.at, { kind, it } = layout.items.get(id) ?? {}, field = kind?.fields[kind.grips?.(it!)[grip]?.field ?? ''];
  const along = (ray: Ray) => { const p = at && onPlane(ray, at.z); return p && at ? into(at, { ...p, yaw: 0 }).x : null; }, start = along(taken);
  let was: Hold | null | undefined;
  return start === null || field?.type !== 'number' ? null : { what: 'end', ids: [id], to(ray, reach) {
    const now = along(ray);
    if (now === null) return null;
    const { site, hold, value } = pulled(layout, id, grip, now - start, reach, was);
    was = hold;
    return { site, hold, says: `${value} ${field.unit}`.trim() };
  } };
}

function cornering(layout: Layout, id: string, i: number, what: 'corner' | 'side'): Grasp {
  let was: Hold | null | undefined;
  return { what, ids: [id], to(ray, reach) {
    const at = onPlane(ray), step = at && cornerTo(layout, id, i, at, reach, was);
    if (step) was = step.hold;
    return step;
  } };
}

export function handled(layout: Layout, ids: readonly string[], robots: Robots, handle: Handle, taken: Ray): Grasp | null {
  if (handle.by === 'turn') return turning(layout, ids, robots, taken);
  if (handle.by === 'end') return pulling(layout, handle.id, handle.grip, taken);
  if (handle.by === 'corner') return cornering(layout, handle.id, handle.i, 'corner');
  const at = onPlane(taken), more = at && laidOut(cornerAdded(layout, handle.id, handle.after, at));
  return more && cornering(more, handle.id, handle.after + 1, 'side');
}

/** Something new on its way to the stage. */
export function carrying(layout: Layout, kind: Kind, asked: { view: Spot; picked: readonly string[]; robots: Robots }, set: Settings = {}): Grasp {
  let yaw = facing(kind, set, asked.view), was: Hold | null | undefined;
  const comes = () => { const [site, id] = added(layout.site, kind, { x: AWAY, y: AWAY, yaw }, set); return { from: laidOut(site), id }; };
  let far = comes();
  return {
    what: 'carry', ids: [], kind,
    to(ray, reach) {
      const p = onPlane(ray);
      if (!p) return null;
      const { site, hold } = dragged(far.from, [far.id], { x: p.x - AWAY, y: p.y - AWAY }, reach, asked.robots, was), item = site.items.find((i) => i.id === far.id)!;
      was = hold;
      const { site: now, id, note } = landed(layout, kind, { ...asked, at: item.at }, { ...set, ...item.set });
      return { site: now, hold, made: id, note };
    },
    turn(quarters) {
      yaw = turned(yaw + (quarters * Math.PI) / 2);
      [far, was] = [comes(), undefined];
    },
  };
}
