/** Goods that don't lie upright: the box round them, and how somebody turns them over in their hands. */
import type { Vec3 } from '../../../math/linear/vec';
import { turned } from '../../frames';
import type { Pose } from '../../types';
import { type Walker, clean, roundTo, spotOf, toward } from '../walk/walker';
import { NEAR, deepOf, wideOf } from './load';

/** What something takes up as it lies, as a box that stands upright. */
export interface Boxed {
  at: Pose;
  size: Vec3;
}

type Lean = Pick<Pose, 'tilt' | 'roll'>;

export const isLeaning = ({ tilt = 0, roll = 0 }: Lean): boolean => tilt !== 0 || roll !== 0;

/** Which way its own top looks, seen along its length, to its left and up. */
const topOf = ({ tilt = 0, roll = 0 }: Lean): Vec3 => [-Math.sin(tilt), -Math.sin(roll) * Math.cos(tilt), Math.cos(roll) * Math.cos(tilt)];

/** How long, wide and high it gets when it leans. */
export function sizeOf([l, w, h]: Vec3, lean: Lean): Vec3 {
  const { tilt = 0, roll = 0 } = lean;
  if (!isLeaning(lean)) return [l, w, h];
  const [ux, uy, uz] = topOf(lean).map(Math.abs), c = Math.cos(tilt), s = Math.sin(tilt);
  const left = [Math.sin(roll) * c * s, Math.cos(roll) * c * c + s * s, Math.sin(roll) * c * c].map(Math.abs);
  return [l * Math.abs(c) + w * left[0] + h * ux, w * left[1] + h * uy, l * Math.abs(s) + w * left[2] + h * uz];
}

/** From the middle of its own underside to the middle of it, turned by `yaw`. */
function toMiddle(high: number, { yaw }: Pose, lean: Lean): Vec3 {
  const [x, y, z] = topOf(lean).map((v) => (v * high) / 2), c = Math.cos(yaw), s = Math.sin(yaw);
  return [c * x - s * y, s * x + c * y, z];
}

export function boxRound(own: Vec3, on: Pose): Boxed {
  if (!isLeaning(on)) return { at: on, size: own };
  const [x, y, z] = toMiddle(own[2], on, on), size = sizeOf(own, on);
  return { at: { x: on.x + x, y: on.y + y, z: on.z + z - size[2] / 2, yaw: on.yaw }, size };
}

/** Where it lies itself when the box round it stands there. */
export function inBox(own: Vec3, box: Pose, lean: Lean): Pose {
  const { x, y, z, yaw } = box;
  if (!isLeaning(lean)) return { x, y, z, yaw };
  const [u, v, w] = toMiddle(own[2], box, lean);
  return { x: x - u, y: y - v, z: z + sizeOf(own, lean)[2] / 2 - w, yaw, tilt: lean.tilt ?? 0, roll: lean.roll ?? 0 };
}

/** How fast something is turned over in the hands (rad/s), and the palms move on it (m/s). */
const TURNS = 2, SHIFTS = 0.25;
/** They begin with it so far from where they set it down (m), and turn round on the way what is no longer than this (m). */
const SOON = 1.8, SMALL = 0.2;

const UPRIGHT = { tilt: 0, roll: 0 };

/** Turns what they hold upright, or just before they set it down as it is to lie there; true once it is so. */
export function leans(now: Walker): boolean {
  const { m, dt } = now, { load, deed } = m, good = now.goods().find((g) => g.id === load?.good);
  if (!load || !good) return true;
  const here = spotOf(now), to = deed?.does === 'put' && isLeaning(deed.to) ? deed : null, soon = to && Math.hypot(here.x - to.stand.x, here.y - to.stand.y) < SOON;
  const { tilt = 0, roll = 0 } = soon ? to.to : UPRIGHT, [left, right] = soon ? to.grip : [0, 0], was = { tilt: load.tilt ?? 0, roll: load.roll ?? 0 };
  // Upright a round bar can be turned on the way without anybody seeing it.
  if (to && Math.hypot(...load.size) < SMALL && !isLeaning(load)) load.yaw = turned(toward(load.yaw, load.yaw + roundTo(load.yaw, to.to.yaw - to.stand.yaw), TURNS * dt));
  const next = { tilt: clean(toward(was.tilt, tilt, TURNS * dt)), roll: clean(toward(was.roll, roll, TURNS * dt)) }, size = sizeOf(good.size, next);
  if (next.tilt !== was.tilt || next.roll !== was.roll) Object.assign(load, next, { size, z: load.z + (load.size[2] - size[2]) / 2 });
  // Turned round or over it may get deeper, and must stay clear of the body.
  load.x = Math.max(load.x, NEAR + deepOf(load.size, load.yaw) / 2);
  load.grip = [toward(load.grip[0], left, SHIFTS * dt), toward(load.grip[1], right, SHIFTS * dt)];
  return next.tilt === tilt && next.roll === roll && load.grip[0] === left && load.grip[1] === right;
}

/** The hands on something: how far their middle is to the left of its middle, and the palms apart (m). */
export const palms = (size: Vec3, yaw: number, [left, right]: readonly [number, number]): { aside: number; wide: number } => ({ aside: (right - left) / 2, wide: wideOf(size, yaw) - left - right });
