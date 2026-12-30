/** Boxes and drums that parts are made up of: how far a place is from one, and where a line goes in and comes out. */
import type { Vec3 } from '../../../math/linear/vec';
import type { Look, PartData, ShapeData } from './data';

/** From its lowest to its highest corner; a drum just fits in between and is `round` that axis: 0 for x, 1 for y, 2 for z. */
export interface Body {
  lo: Vec3;
  hi: Vec3;
  round?: 0 | 1 | 2;
  color?: string;
  look?: Look;
}

/** Of a frame's beams and a tray's walls, where nobody says (m). */
const THICK = { frame: 0.04, tray: 0.004 };
const AXES = ['x', 'y', 'z'] as const;

export const boxed = ([x, y, z]: Vec3, [l, w, h]: Vec3): Body => ({ lo: [x - l / 2, y - w / 2, z], hi: [x + l / 2, y + w / 2, z + h] });

/** Twelve beams along the edges of a box, which meet but don't lie in each other. */
function beams([x, y, z]: Vec3, [l, w, h]: Vec3, t: number): Body[] {
  const [a, b] = [(l - t) / 2, (w - t) / 2], four = (at: (s: number, r: number) => Body) => [1, -1].flatMap((s) => [1, -1].map((r) => at(s, r)));
  return [
    ...four((s, r) => boxed([x + s * a, y + r * b, z], [t, t, h])),
    ...four((s, r) => boxed([x, y + s * b, r > 0 ? z + h - t : z], [l - 2 * t, t, t])),
    ...four((s, r) => boxed([x + s * a, y, r > 0 ? z + h - t : z], [t, w - 2 * t, t])),
  ];
}

const walls = ([x, y, z]: Vec3, [l, w, h]: Vec3, t: number): Body[] => [
  boxed([x, y, z], [l, w, t]),
  ...[1, -1].map((s) => boxed([x, y + (s * (w - t)) / 2, z + t], [l, t, h - t])),
  ...[1, -1].map((s) => boxed([x + (s * (l - t)) / 2, y, z + t], [t, w - 2 * t, h - t])),
];

function round(at: Vec3, [across, long]: readonly [number, number], axis: 'x' | 'y' | 'z'): Body {
  const k = AXES.indexOf(axis) as 0 | 1 | 2;
  return { ...boxed(at, [0, 1, 2].map((i) => (i === k ? long : across)) as Vec3), round: k };
}

/** A shape of a part whose underside has its middle there. */
export function bodiesOf({ box, frame, tray, drum, axis = 'z', thick, at: [x, y, z] = [0, 0, 0], twice, color, look }: ShapeData, [u, v, w]: Vec3): Body[] {
  const sides = [[x, y], ...(twice?.includes('x') ? [[-x, y]] : []), ...(twice?.includes('y') ? [[x, -y]] : []), ...(twice === 'xy' ? [[-x, -y]] : [])];
  return sides.flatMap(([a, b]) => {
    const at: Vec3 = [u + a, v + b, w + z];
    if (frame) return beams(at, frame, thick ?? THICK.frame);
    if (tray) return walls(at, tray, thick ?? THICK.tray);
    return drum ? [round(at, drum, axis)] : box ? [boxed(at, box)] : [];
  }).map((body) => ({ ...body, ...(color && { color }), ...(look && { look }) }));
}

/** All that a part is made up of, where it goes on the whole. */
export const bodiesIn = ({ size, at, shapes = [{ box: size }], color, look }: PartData): Body[] =>
  shapes.flatMap((s) => bodiesOf({ ...s, color: s.color ?? color, look: s.look ?? (s.color ? undefined : look) }, at));

/** Less than 0 inside. */
export function offFrom({ lo, hi, round }: Body, p: Vec3): number {
  const q = [0, 1, 2].map((k) => Math.abs(p[k] - (lo[k] + hi[k]) / 2) - (hi[k] - lo[k]) / 2);
  if (round !== undefined) {
    const [i, j] = [0, 1, 2].filter((k) => k !== round), r = (hi[i] - lo[i]) / 2;
    [q[i], q[j]] = [Math.hypot(p[i] - (lo[i] + hi[i]) / 2, p[j] - (lo[j] + hi[j]) / 2) - r, -Infinity];
  }
  return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(q[0], q[1], q[2]), 0);
}

/** From where to where a line is in it, in lengths of its way; null where it goes past. */
export function within({ lo, hi, round }: Body, from: Vec3, way: Vec3): [number, number] | null {
  let near = -Infinity, far = Infinity;
  const cut = (a: number, b: number) => void ([near, far] = [Math.max(near, Math.min(a, b)), Math.min(far, Math.max(a, b))]);
  for (let k = 0; k < 3; k++) {
    if (round !== undefined && k !== round) continue;
    if (way[k]) cut((lo[k] - from[k]) / way[k], (hi[k] - from[k]) / way[k]);
    else if (from[k] < lo[k] || from[k] > hi[k]) return null;
  }
  if (round !== undefined) {
    const [i, j] = [0, 1, 2].filter((k) => k !== round), r = (hi[i] - lo[i]) / 2, u = from[i] - (lo[i] + hi[i]) / 2, v = from[j] - (lo[j] + hi[j]) / 2;
    const a = way[i] ** 2 + way[j] ** 2, b = u * way[i] + v * way[j], c = u * u + v * v - r * r, root = b * b - a * c;
    if (a < 1e-12 ? c > 0 : root < 0) return null;
    if (a >= 1e-12) cut((-b - Math.sqrt(root)) / a, (-b + Math.sqrt(root)) / a);
  }
  return near < far ? [near, far] : null;
}
