/** Between an item's own frame and the stage's. */
import type { Pose, Spot } from './types';

export const turned = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** `p` in the frame of `at`, seen from where `at` is given. Heights are the same in both. */
export function out<P extends Spot>(at: Spot, p: P): P {
  const c = Math.cos(at.yaw), s = Math.sin(at.yaw);
  return { ...p, x: at.x + c * p.x - s * p.y, y: at.y + s * p.x + c * p.y, yaw: turned(at.yaw + p.yaw) };
}

/** Back into the frame of `at`: the inverse of `out`. */
export function into<P extends Spot>(at: Spot, p: P): P {
  const c = Math.cos(at.yaw), s = Math.sin(at.yaw), dx = p.x - at.x, dy = p.y - at.y;
  return { ...p, x: c * dx + s * dy, y: -s * dx + c * dy, yaw: turned(p.yaw - at.yaw) };
}

/** `into(to, out(from, p))` but for the turn, and quick for many points: the same to the last digit. */
export function across(from: Spot, to: Spot): (p: { x: number; y: number }) => { x: number; y: number } {
  const c = Math.cos(from.yaw), s = Math.sin(from.yaw), k = Math.cos(to.yaw), n = Math.sin(to.yaw);
  return ({ x, y }) => {
    const dx = from.x + c * x - s * y - to.x, dy = from.y + s * x + c * y - to.y;
    return { x: k * dx + n * dy, y: -n * dx + k * dy };
  };
}

/** How something lies on a slope that rises by `tilt`, when it is turned by `turn` against the way up. */
export const leaning = (tilt: number, turn: number): Pick<Pose, 'tilt' | 'roll'> =>
  ({ tilt: Math.asin(Math.sin(tilt) * Math.cos(turn)), roll: Math.atan2(-Math.sin(tilt) * Math.sin(turn), Math.cos(tilt)) });

/** The two ends of something `length` long that lies along x, each looking away from the other. */
export const endsOf = (length: number): [Spot, Spot] => [{ x: length / 2, y: 0, yaw: 0 }, { x: -length / 2, y: 0, yaw: Math.PI }];

export const flat = (x = 0, y = 0, yaw = 0): Spot => ({ x, y, yaw });
export const upon = (z: number, x = 0, y = 0, yaw = 0): Pose => ({ x, y, z, yaw });
