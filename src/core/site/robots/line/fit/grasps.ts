/** Where the cups of a gripper lie on a panel, or how its jaws go round a wheel, and how it is turned for that. */
import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../../../math/linear/vec';
import { HOOKS } from '../../../line/hangers/track';
import { through } from '../../../products/car/body/cast';
import { PANELS, type PanelId, isWheel } from '../../../products/car/panels';
import type { Grip } from '../../arm/types';

/** A way to hold a panel, in the panel's own frame: the working end, the way out of the panel there, and which way the tool's side is. */
export interface Grasp {
  p: Vec3;
  n: Vec3;
  side: Vec3;
  /** How much further than the working end the panel is under each cup; below 0 nearer (m). */
  deep: readonly number[];
}

/** Cups that nobody says more of give way so far in all (m); a cup stands out by such a share of that until it is pushed in. */
const GIVES = 0.012, OUT = 0.22;
/** From so far inside the car its outside is looked for (m), and a cup may reach so far over the edge of a panel's box (m). */
const INSIDE = 0.2, OVER = 0.01;

/** Doors and tailgates are only whole below their windows (m). */
const BELOW: Partial<Record<PanelId, number>> = { 'door-front-left': 0.81, 'door-front-right': 0.81, 'door-rear-left': 0.81, 'door-rear-right': 0.81, tailgate: 0.86 };

/** A wheel has so many nuts, and a tool for it so many jaws. The middle of a jaw is at least that far round from the hooks that the wheel hangs on (rad). */
const NUTS = 5, JAWS = 3, CLEAR = 0.32;

/** With a nut runner on each nut and no jaw where a hook is. */
function roundWheel({ deep = 0 }: Grip, what: PanelId): Grasp[] {
  const { at, hold: { p, n } } = PANELS[what], turns = (k: number) => Array.from({ length: k }, (_, i) => (2 * Math.PI * i) / k), hooks = [1, -1].map((s) => s * Math.asin(HOOKS) - Math.PI / 2);
  const isClear = (a: number) => turns(JAWS).every((by) => hooks.every((h) => Math.cos(a + by - h) < Math.cos(CLEAR)));
  return turns(NUTS).filter(isClear).map((a) => ({ p: sub(sub(p, at), scale(n, deep)), n, side: [Math.cos(a), 0, Math.sin(a)], deep: [] }));
}

/** All that hold it: with every cup on the sheet, by quarter turns, or the jaws round a wheel. */
export function graspsOf(grip: Grip, what: PanelId): Grasp[] {
  if (isWheel(what) || grip.bolts) return isWheel(what) && grip.bolts ? roundWheel(grip, what) : [];
  const { cups = [[0, 0, 0]], gives = GIVES } = grip;
  const { at, size, hold: { p, n } } = PANELS[what], first: Vec3 = Math.abs(n[0]) < Math.SQRT1_2 ? [1, 0, 0] : [0, 1, 0], along = normalize(sub(first, scale(n, dot(first, n)))), across = cross(n, along);
  return [along, scale(along, -1), across, scale(across, -1)].flatMap((side) => {
    const other = cross(n, side), on = cups.map(([x, z]) => { const from = add(p, add(scale(side, x), scale(other, z))), q = through(sub(from, scale(n, INSIDE)), n); return { q, deep: -dot(sub(q, from), n) }; });
    const isOn = on.every(({ q }, i) => {
      const r = cups[i][2], far = n.map((v) => r * Math.sqrt(Math.max(0, 1 - v * v)) - OVER), z = q[2] - at[2];
      return Math.abs(q[0] - at[0]) + far[0] <= size[0] / 2 && Math.abs(q[1] - at[1]) + far[1] <= size[1] / 2 && z - far[2] >= 0 && z + far[2] <= size[2] && q[2] + far[2] < (BELOW[what] ?? Infinity);
    });
    const all = on.map((o) => o.deep), most = Math.max(...all);
    if (!isOn || most - Math.min(...all) > gives) return [];
    // Pushed on until the last of them has got there.
    const more = Math.max(0, most - OUT * gives);
    return [{ p: sub(sub(p, at), scale(n, more)), n, side, deep: all.map((v) => v - more) }];
  });
}
