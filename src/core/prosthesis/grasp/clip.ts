/**
 * A grip around a real object. A stand brings it into the open hand, every digit closes until it meets the surface and
 * stops there, the stand drops away so the fingers hold it alone, then comes back, the hand opens and it is carried off.
 */
import type { Vec3 } from '../../math/linear/vec';
import { along } from '../closure';
import { jointsFor, type MotorMap } from '../motors';
import { armHeight } from '../stand';
import type { GraspClip, GraspPlan } from './types';

const BEAT = { bring: 1.5, close: 1.2, settle: 0.1, drop: 0.65, hold: 1.2, raise: 0.65, release: 0.9, take: 1.5, rest: 0.4 };
/** A rail stays where it is, so there is nothing to bring, drop or take. */
const RAIL = { ...BEAT, bring: 0.7, settle: 0, drop: 0, raise: 0, take: 0.1 };
const LEAD = 0.6;
/** Where the stand waits with the object, and where it stands off while the fingers hold it alone, per side. */
const PARK: Vec3 = [0.15, -0.02, -0.11];
const CLEAR: Vec3 = [0.035, 0, -0.06];
/** The stand's arm stays this far off the floor. */
const FLOOR_GAP = 0.008;

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
const ease = (x: number) => x * x * x * (10 + x * (6 * x - 15));
/** Quick off the mark, slowing into the contact, as a reach does. */
const reach = (x: number) => ease(1 - (1 - x) ** 1.6);

/** Plays a solved grasp. Starts by easing from `start` to the open hand. */
export function graspClip(plan: GraspPlan, map: MotorMap, q0: number[], start: number[]): GraspClip {
  const { open, digits, held, stand } = plan;
  const beat = stand.posts ? RAIL : BEAT;
  const last = Math.max(0, ...digits.map((d) => d.delay));
  const closed = beat.bring + beat.close + last;
  const dropped = closed + beat.settle + beat.drop;
  const back = dropped + beat.hold;
  const under = back + beat.raise;
  const opened = under + beat.release + last;
  const taken = opened + beat.take;
  const period = taken + beat.rest;
  const lead = start.some((v, i) => Math.abs(v - open[i]) > 1e-3) ? LEAD : 0;
  const local = (t: number) => (((t - lead) % period) + period) % period;
  // Under a low hand there is no room to sink, so the stand goes out to the side instead.
  const room = Math.max(armHeight(stand) - plan.floor - FLOOR_GAP, 0);
  const sunk = (v: Vec3): Vec3 => {
    const down = Math.min(-v[2], room);
    return stand.posts ? [0, 0, 0] : [stand.side * (v[0] + (-v[2] - down)), v[1], -down];
  };
  const park = sunk(PARK), clear = sunk(CLEAR);

  const motorsAt = (t: number): number[] => {
    const u = [...open];
    for (const d of digits) {
      const w = t < under ? reach(clamp01((t - beat.bring - d.delay) / beat.close)) : 1 - ease(clamp01((t - under - (last - d.delay)) / beat.release));
      const v = along(d.path, w);
      for (const m of d.motors) u[m] = v[m];
    }
    return u;
  };

  /** How far off its seat the object is: 1 parked, 0 in the hand. */
  const away = (t: number) => (t < beat.bring ? 1 - ease(t / beat.bring) : t > opened ? ease(clamp01((t - opened) / beat.take)) : 0);
  const stood = (t: number) => (t < back ? ease(clamp01((t - closed - beat.settle) / Math.max(beat.drop, 1e-6))) : 1 - ease(clamp01((t - back) / Math.max(beat.raise, 1e-6))));
  return {
    period,
    lead,
    shape: held.shape,
    standing: stand,
    beats: { arriving: beat.bring * 0.45, open: beat.bring * 0.98, closing: beat.bring + beat.close * 0.45, contact: closed, hold: dropped + beat.hold * 0.5, release: under + beat.release * 0.6 },
    at(t) {
      if (t < lead) {
        const w = ease(clamp01(t / lead));
        return jointsFor(map, start.map((v, i) => v + (open[i] - v) * w), q0);
      }
      return jointsFor(map, motorsAt(local(t)), q0);
    },
    held(t) {
      const w = t < lead ? 1 : away(local(t));
      return { R: held.pose.R, p: [0, 1, 2].map((i) => held.pose.p[i] + park[i] * w) as Vec3 };
    },
    stand(t) {
      const x = t < lead ? 0 : local(t), w = t < lead ? 1 : away(x), d = t < lead ? 0 : stood(x);
      return [0, 1, 2].map((i) => park[i] * w + clear[i] * d) as Vec3;
    },
  };
}
