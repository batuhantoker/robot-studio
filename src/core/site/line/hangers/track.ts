/** The way hangers go: out of a closed box, along one side of a loop to the front, round there, and back along the other side; and how panels hang on them. */
import { matMul, rodrigues } from '../../../math/linear/mat3';
import { applyTransform } from '../../../math/linear/transform';
import type { Vec3 } from '../../../math/linear/vec';
import { out } from '../../frames';
import { PANELS, type PanelId } from '../../products/car/panels';
import type { Pose, Spot } from '../../types';

/** Its sides are so far from the middle, and it turns as tightly at the front; so high are the rail and the places where a robot holds the panels (m). */
export const LOOP = { r: 0.9, rail: 3, hold: 1.45 };
/** Its two hooks have a panel by its lower edge, each this share of its length from the middle to the end. */
export const HOOKS = 0.55;
/** From the end of a side to the foremost point (m). */
export const BEND = (Math.PI / 2) * LOOP.r;
/** Between two panels (m). */
const GAP = 0.45;

/** Where a hanger is that is `s` past the foremost point, or below 0 before it, and which way is out of the loop there. */
export function onTrack(s: number): Spot {
  const { r } = LOOP, a = 0 - s / r;
  if (Math.abs(s) < BEND) return { x: r * (Math.cos(a) - 1), y: r * Math.sin(a), yaw: a };
  const side = s < 0 ? 1 : -1;
  return { x: BEND - r - Math.abs(s), y: side * r, yaw: (side * Math.PI) / 2 };
}

/** How it hangs, in the frame of its hanger: x is out of the loop, y back along it. */
export interface Hung {
  at: Pose;
  /** From the hanger's middle: how far it reaches into the loop and out of it, how long it is along the loop to either side, and from where to where it goes up (m). */
  in: number;
  out: number;
  back: number;
  front: number;
  low: number;
  high: number;
}

/** What is on a car's side hangs as it is there. What lies flat on it hangs on its edge, and all of them with their outside out of the loop. */
function hangs(what: PanelId): Hung {
  const { at, size: [l, w, h], hold: { p, n } } = PANELS[what], isFlat = n[2] > Math.SQRT1_2, roll = isFlat ? Math.PI / 2 : 0;
  const yaw = isFlat ? Math.PI / 2 : Math.abs(n[1]) > Math.abs(n[0]) ? (-Math.sign(n[1]) * Math.PI) / 2 : n[0] > 0 ? 0 : Math.PI;
  const own = { R: matMul(rodrigues([0, 0, 1], yaw), rodrigues([1, 0, 0], roll)), p: [0, 0, 0] as Vec3 }, held = applyTransform(own, [p[0] - at[0], p[1] - at[1], p[2] - at[2]]);
  const all = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => applyTransform(own, [i & 1 ? l / 2 : -l / 2, i & 2 ? w / 2 : -w / 2, i & 4 ? h : 0])), least = (k: number) => Math.min(...all.map((v) => v[k])), most = (k: number) => Math.max(...all.map((v) => v[k]));
  // Its middle is under the rail, and where it is held is right before the robot.
  const [x, y, z] = [-(least(0) + most(0)) / 2, -held[1], LOOP.hold - held[2]];
  return { at: { x, y, z, yaw, ...(roll && { roll }) }, in: -(least(0) + x), out: most(0) + x, front: -(least(1) + y), back: most(1) + y, low: least(2) + z, high: most(2) + z };
}

const known = new Map<PanelId, Hung>();

export function hungAs(what: PanelId): Hung {
  const was = known.get(what) ?? hangs(what);
  known.set(what, was);
  return was;
}

/** Where a panel is whose hanger is there. */
export const hungAt = (what: PanelId, s: number): Pose => out(onTrack(s), hungAs(what).at);

/** From one hanger to the next where these come by turns (m). */
export const pitchOf = (panels: readonly PanelId[]): number => Math.max(...panels.map((what) => hungAs(what).front + hungAs(what).back)) + GAP;
