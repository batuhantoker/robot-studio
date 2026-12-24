/** The shapes a design gives a body by hand, as solids, with the space each one takes up. */
import { type Vec3, add, normalize, scale, sub } from '../../../../core/math/linear/vec';
import type { ShapeOp } from '../../../../core/robot/schema/design/body';
import { block, box, cone, dome, drum, half, revolved, sphere, tube } from '../field/primitives';
import { type Solid, meet, piece } from '../field/solid';

export interface Bound {
  at: Vec3;
  r: number;
  /** Tighter than the sphere, when the shape's own planes give it. */
  box?: [Vec3, Vec3];
}

/** A flat-ended cylinder as three faces, so its rims stay true edges. `ends` scales their mesh cell: a shelf narrower than a cell falls between the triangles. */
export function crispDrum(a: Vec3, b: Vec3, r: number, ends = 1): Solid {
  const n = normalize(sub(b, a));
  return meet(piece(tube(a, n, r)), piece(half(a, scale(n, -1)), ends), piece(half(b, n), ends));
}

export function shapeSolid(op: ShapeOp, o: Vec3): { solid: Solid; bound: Bound } {
  const shape = bareShape(op, o);
  return op.above === undefined ? shape : { ...shape, solid: meet(shape.solid, piece(half(add(o, [0, 0, op.above]), [0, 0, -1]))) };
}

function bareShape(op: ShapeOp, o: Vec3): { solid: Solid; bound: Bound } {
  const at = (p: Vec3) => add(o, p);
  if ('sphere' in op) return { solid: piece(sphere(at(op.sphere), op.r)), bound: { at: at(op.sphere), r: op.r } };
  if ('cone' in op) {
    const [a, b] = op.cone.map(at);
    return { solid: piece(cone(a, b, op.r[0], op.r[1])), bound: { at: scale(add(a, b), 0.5), r: Math.hypot(...sub(a, b)) / 2 + Math.max(...op.r) } };
  }
  if ('drum' in op) {
    const [a, b] = op.drum.map(at);
    return { solid: op.round ? piece(drum(a, b, op.r, op.round)) : crispDrum(a, b, op.r, 0.35), bound: { at: scale(add(a, b), 0.5), r: Math.hypot(...sub(a, b)) / 2 + op.r } };
  }
  if ('dome' in op) return { solid: piece(dome(at(op.dome), op.axis, op.r, op.h)), bound: { at: at(op.dome), r: Math.max(op.r, op.h) } };
  if ('box' in op) return { solid: piece(box(at(op.box), op.size, op.round, op.axis)), bound: { at: at(op.box), r: Math.hypot(...op.size) } };
  if ('planes' in op) {
    const points = op.planes.map((p) => at(p.at));
    const centre = scale(points.reduce(add), 1 / points.length);
    const planes = op.planes.map((p) => half(at(p.at), p.normal));
    // Square to the axes, the planes are the box: a sphere round a long slab would cost the whole body its mesh cell.
    const face = (a: number, sign: 1 | -1) => op.planes.flatMap((p, i) => (normalize(p.normal)[a] * sign > 0.999 ? [points[i][a]] : []))[0];
    const [lo, hi] = [[0, 1, 2].map((a) => face(a, -1)), [0, 1, 2].map((a) => face(a, 1))];
    const box: [Vec3, Vec3] | undefined = [...lo, ...hi].every((v) => v !== undefined) ? [lo as Vec3, hi as Vec3] : undefined;
    return { solid: op.round ? piece(block(planes, op.round), 0.6) : meet(...planes.map((f) => piece(f))), bound: { at: centre, r: Math.max(...points.map((p) => Math.hypot(...sub(p, centre)))) * 1.5, box } };
  }
  const reach = Math.max(...op.outline.map(([r, h]) => Math.hypot(r, h)));
  return { solid: piece(revolved(at(op.revolve), op.axis, op.outline)), bound: { at: at(op.revolve), r: reach } };
}
