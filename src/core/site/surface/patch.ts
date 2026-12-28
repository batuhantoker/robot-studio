/** The surface of a part where it is held: any place on it with the way out of it, and dots all over it that each remember what they got. */
import { type Transform, applyTransform } from '../../math/linear/transform';
import { matVec } from '../../math/linear/mat3';
import { type Vec3, cross, norm, normalize, sub } from '../../math/linear/vec';
import { SHAPES, type ShapeId } from './shapes';

/** A place on a surface, and which way is out of it. */
export interface Place {
  p: Vec3;
  n: Vec3;
}

export interface Patch {
  /** So far along and across, 0 to 1; past its edges it goes on straight. */
  at(u: number, v: number): Place;
  /** How long and how wide it is, measured on it where that is the most (m). */
  long: number;
  wide: number;
  /** So many dots along it and across it: dot `i + j * along` is in the middle of its field. */
  along: number;
  across: number;
  /** Three numbers for each dot. */
  dots: Float64Array;
  outs: Float64Array;
}

/** Dots are no further apart than this (m). */
export const DOT = 0.02;
/** So far to each side a slope is measured, and so many pieces a length. */
const NEAR = 1e-4, PIECES = 24;

/** The longest of some lines on it. */
function longest(line: (s: number, k: number) => Vec3): number {
  const long = (k: number) => Array.from({ length: PIECES }, (_, i) => norm(sub(line((i + 1) / PIECES, k), line(i / PIECES, k)))).reduce((a, b) => a + b, 0);
  return Math.max(...[0, 0.25, 0.5, 0.75, 1].map(long));
}

/** `to` takes the part's own frame to where it is held. */
export function patchOf(id: ShapeId, long: number, wide: number, to: Transform): Patch {
  const { at } = SHAPES[id], point = (u: number, v: number) => at(u, v, long, wide), within = (s: number) => Math.min(Math.max(s, NEAR), 1 - NEAR);
  const place = (u: number, v: number): Place => {
    const u0 = within(u), v0 = within(v), p = point(u0, v0), slope = (a: Vec3, b: Vec3): Vec3 => sub(a, b).map((d) => d / (2 * NEAR)) as Vec3;
    const du = slope(point(u0 + NEAR, v0), point(u0 - NEAR, v0)), dv = slope(point(u0, v0 + NEAR), point(u0, v0 - NEAR));
    return { p: applyTransform(to, p.map((x, k) => x + du[k] * (u - u0) + dv[k] * (v - v0)) as Vec3), n: matVec(to.R, normalize(cross(du, dv))) };
  };
  const size = { long: longest(point), wide: longest((s, k) => point(k, s)) }, along = Math.ceil(size.long / DOT), across = Math.ceil(size.wide / DOT);
  const dots = new Float64Array(3 * along * across), outs = new Float64Array(dots.length);
  for (let j = 0; j < across; j++) for (let i = 0; i < along; i++) {
    const { p, n } = place((i + 0.5) / along, (j + 0.5) / across), k = 3 * (i + j * along);
    dots.set(p, k);
    outs.set(n, k);
  }
  return { at: place, ...size, along, across, dots, outs };
}

/** A tool that is no deeper than this only touches it, and what is further behind than that is behind all of it (m). */
const TOUCH = 0.01, BEHIND = 0.3;

/** Whether the end of a tool that reaches so far `around` that point is right behind it, where it would have gone through, no deeper than that (m). */
export function isUnder({ dots, outs }: Pick<Patch, 'dots' | 'outs'>, [x, y, z]: Vec3, around: number, most = BEHIND): boolean {
  let least = Infinity, at = 0;
  for (let k = 0; k < dots.length; k += 3) {
    const d = (dots[k] - x) ** 2 + (dots[k + 1] - y) ** 2 + (dots[k + 2] - z) ** 2;
    if (d < least) [least, at] = [d, k];
  }
  const deep = (dots[at] - x) * outs[at] + (dots[at + 1] - y) * outs[at + 1] + (dots[at + 2] - z) * outs[at + 2];
  // Past its edges the nearest dot is off to the side.
  return deep > TOUCH && deep < most && least - deep * deep < (DOT + around) ** 2;
}

export const countOf = ({ along, across }: Pick<Patch, 'along' | 'across'>): number => along * across;
