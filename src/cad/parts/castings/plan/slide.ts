/** Where a prismatic joint's bar, guide and drive lie along its axis. */
import { type Vec3, cross, dot, norm, normalize, perpendicular, sub } from '../../../../core/math/linear/vec';
import type { SlideDesign } from '../../../../core/robot/schema/design/joint';
import type { Joint, Slide, SlideDrive } from './types';

const barWidth = (d: SlideDesign | undefined, radius: number) => d?.r ?? radius * 0.6;
export const guideWidth = (d: SlideDesign | undefined, radius: number) => d?.outer ?? barWidth(d, radius) * 1.9 + 0.004;

function planDrive(r: number, guide: [number, number], d: SlideDesign | undefined): SlideDrive {
  const rack = r * 0.24, wheel = Math.max(r * 0.42, 0.005), worm = wheel * 0.42, motor = d?.motor ?? Math.max(r * 0.52, 0.007), length = motor * 2.8;
  const wheelAt = r + rack + wheel * 0.9;
  const wormAt = wheelAt + wheel + worm * 0.75;
  const half = wheel * 0.75;
  const away = d?.away ?? 1;
  const at = d?.wheel ?? (guide[0] + guide[1]) / 2 - (away * (length + half - wheel)) / 2;
  const pad = Math.max(0.011, r * 0.26);
  const [near, far] = [at - away * (wheel + pad), at + away * (half + length + pad)];
  return { rack, rackWidth: r * 0.38, wheel, worm, motor, length, at, away, wheelAt, wormAt, pod: motor + pad, span: [Math.min(near, far), Math.max(near, far)] };
}

/** `next` is where the child's far end lies. Every span keeps clear by construction, at both ends of the stroke. */
export function planSlide(j: Joint, prev: Joint | undefined, next: Vec3, d: SlideDesign | undefined, gap: number): Slide {
  const [lo, hi] = j.link.dofs[0].limits;
  const ahead = dot(sub(next, j.origin), j.axis);
  const form = d?.form ?? (j.index > 0 && norm(sub(next, j.origin)) > 1e-9 && Math.abs(ahead) >= 0.7 * norm(sub(next, j.origin)) ? 'quill' : 'rail');
  const r = barWidth(d, j.link.radius * 1.9), outer = guideWidth(d, j.link.radius * 1.9);
  const length = d?.guide ?? Math.max(outer * 2.4, 0.03);
  // Square to the world's y where it can be: a section is cut along y, so the drive then lies in its plane.
  const across = cross([0, 1, 0], j.axis);
  const common = { form, r, square: !!d?.square, side: d?.side ?? (norm(across) > 0.1 ? normalize(across) : perpendicular(j.axis)), outer, stroke: [lo, hi] as [number, number], free: !!d?.free, cut: d?.cut, paint: d?.paint };
  const driven = (guide: [number, number]) => (d?.drive === false ? null : planDrive(r, guide, d));
  if (form === 'rail') {
    const c = d?.centre ?? 0;
    const guide: [number, number] = [c - length / 2, c + length / 2];
    const towardsParent = prev ? dot(sub(prev.origin, j.origin), j.axis) : -j.axis[2];
    // Off the rail's free end from anywhere on it.
    return { ...common, guide, drive: driven(guide), opens: d?.opens ?? hi - lo + length + r * 2, bar: d?.bar ?? [lo + guide[0] - gap, hi + guide[1] + gap], foot: towardsParent > 1e-6 ? 1 : 0 };
  }
  const front = d?.front ?? ahead - Math.min(Math.abs(ahead) * 0.25, r * 1.5);
  const c = d?.centre ?? Math.min(0, front + lo - gap - length / 2);
  const guide: [number, number] = [c - length / 2, c + length / 2];
  const back = d?.back ?? guide[1] - length * 0.5 - hi;
  return { ...common, guide, drive: driven(guide), opens: d?.opens ?? guide[1] - back - lo + r * 2, bar: [back, front], foot: 0 };
}
