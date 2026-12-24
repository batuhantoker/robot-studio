/** A body's solid: bulges and seats at its two ends, a neck between them, cut back flat at every interface. */
import { type Vec3, add, dot, normalize, perpendicular, scale, sub } from '../../../../core/math/linear/vec';
import type { BodyDesign } from '../../../../core/robot/schema/design/body';
import { common, joined, once, without } from '../field/combine';
import { type Field, cone, dome, drum, half, tube } from '../field/primitives';
import { type Solid, carve, carveSoft, flip, meet, merge, piece } from '../field/solid';
import { type End, faceRadius } from './ends';
import { type Bound, shapeSolid } from './shapes';

export interface Cast {
  solid: Solid;
  lo: Vec3;
  hi: Vec3;
  /** Size that sets the fillets. */
  size: number;
  /** Widest fillet between its parts. */
  blend: number;
  /** Mesh cell. */
  cell: number;
  /** Clear space between the solid and `lo`..`hi`. */
  pad: number;
  /** What the hollow follows, when not the whole solid. */
  shell?: Field;
  /** Holes bars run through. */
  bores?: Field[];
}

const MOST_CELLS = 170;
/** Where a knuckle's flat face gives way to the neck, in radii from the axis. */
const BEND = 1.3;

export const cellFor = (size: number) => Math.min(0.0045, Math.max(0.0012, size / 17));

/** Away from the interface and towards the far end, square to the joint axis. */
function towards(e: End, far: Vec3): Vec3 {
  const d = sub(far, e.at);
  const w = sub(d, scale(e.n, dot(d, e.n)));
  return dot(w, w) > 1e-10 ? normalize(w) : perpendicular(e.n);
}

function anchor(e: End, far: Vec3, collar: number): { at: Vec3; r: number } {
  if (e.kind === 'guide') return { at: e.at, r: e.side.waist };
  if (e.kind !== 'knuckle') return { at: sub(e.at, scale(e.n, collar)), r: e.side.radius };
  const w = towards(e, far);
  return { at: add(add(e.at, scale(e.n, -e.side.depth * 0.3)), scale(w, e.side.radius * 0.82)), r: e.side.waist };
}

/** The casting from `ends`; `origin` is what design points are relative to. */
export function castBody(ends: End[], origin: Vec3, design: BodyDesign | undefined, gap: number, foot: Field[] = [], footBounds: Bound[] = []): Cast | null {
  const parts: Field[] = [...foot];
  const bounds: Bound[] = [...footBounds];
  const size = design?.size ?? Math.max(...ends.map((e) => e.side.radius), 0);
  const collar = design?.collar ?? 0;
  for (const e of ends) {
    if (e.kind === 'knuckle') {
      parts.push(dome(e.bulge, e.n, e.side.radius, e.side.depth));
      bounds.push({ at: e.bulge, r: Math.max(e.side.radius, e.side.depth) });
    } else if (e.sleeve) {
      parts.push(e.sleeve.form);
      bounds.push(e.sleeve.bound);
    } else {
      bounds.push({ at: e.at, r: e.side.radius });
    }
  }
  if (ends.length === 2 && design?.neck !== false) {
    const [a, b] = [anchor(ends[0], ends[1].at, collar), anchor(ends[1], ends[0].at, collar)];
    const path = [a, ...(design?.spine ?? []).map((p) => ({ at: add(origin, p.at), r: p.r })), b];
    const legs = path.slice(1).map((p, i) => cone(path[i].at, p.at, path[i].r, p.r));
    const neck = legs.length > 1 ? joined(legs, size * 0.25) : legs[0];
    // A straight wall that is tangent to the neck's end sphere: a smooth union of the two would swell past the seat.
    // It also runs on past the interface, so its own end edge stays clear of the seam the plane cuts.
    const walls = ends.flatMap((e, i) => (e.kind === 'seat' && collar > 0 ? [drum(add(e.at, scale(e.n, size * 0.3)), i ? b.at : a.at, e.side.radius)] : []));
    parts.push((x, y, z) => {
      let d = neck(x, y, z);
      for (const w of walls) d = Math.min(d, w(x, y, z));
      return d;
    });
    bounds.push(...path);
  }
  const shapes = (design?.shapes ?? []).map((op) => ({ op, ...shapeSolid(op, origin) }));
  for (const { op, solid, bound } of shapes) {
    // A cut only takes away, so it says nothing about where the body reaches.
    if (!op.cut) bounds.push(bound);
    if (!op.cut && !op.crisp && !op.last) parts.push(solid.f);
  }
  const lo: Vec3 = [Infinity, Infinity, Infinity], hi: Vec3 = [-Infinity, -Infinity, -Infinity];
  const pad = size * 0.12 + 0.002;
  for (const { at, r, box: tight } of bounds) for (let a = 0; a < 3; a++) {
    lo[a] = Math.min(lo[a], (tight ? tight[0][a] : at[a] - r) - pad);
    hi[a] = Math.max(hi[a], (tight ? tight[1][a] : at[a] + r) + pad);
  }
  // A big body must not buy its fine cell with a dense grid hundreds of megabytes large; a long slim one costs little.
  const cell = Math.max(design?.cell ?? cellFor(size), Math.cbrt((hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2])) / MOST_CELLS);
  const blend = design?.blend ?? size * 0.32;
  // A soft cut goes into the one smooth field, where it has no edge for a mesh or the ink overlay to find.
  let smooth: Field | null = parts.length ? joined(parts, blend) : null;
  for (const { op, solid: shape } of shapes) if (op.cut && op.soft && smooth) smooth = without(smooth, shape.f, op.blend ?? 0);
  let solid: Solid | null = smooth && piece(smooth);
  const host = shapes.find((s) => s.op.host);
  for (const { op, solid: shape } of shapes) {
    if (op.cut && !op.soft) {
      if (solid) solid = op.blend ? carveSoft(solid, shape, () => op.blend!) : carve(solid, shape);
    } else if (op.crisp && !op.last) {
      // A fillet this narrow is only a cell or two wide on the body's own mesh.
      solid = !solid ? shape : op.blend ? flip(carveSoft(flip(solid), shape, () => op.blend!, 0.4)) : merge(solid, shape);
    }
  }
  if (!solid) return null;
  let shell: Solid | undefined = host?.solid;
  // A draft changes the mesh, not the shape: fillets scaled by its coarse cell would round away real contact.
  const edge = (design?.draft ? cellFor(size) : cell) * 3;
  for (const e of ends) {
    const face = sub(e.at, scale(e.n, gap / 2));
    if (e.kind === 'knuckle') {
      const far = ends.find((o) => o !== e)?.at ?? add(e.at, perpendicular(e.n));
      const w = towards(e, far);
      const bend = add(e.at, scale(w, e.side.radius * BEND));
      const m = sub(scale(e.n, 0.62), scale(w, 0.78));
      const rim = faceRadius(e) * 1.02, wide = rim + e.side.radius * 0.26;
      const axisField = tube(e.at, e.n, 0);
      // True edge round the interface disc, fading into a soft shoulder down the neck.
      const soft: Field = (x, y, z) => {
        const t = Math.min(1, Math.max(0, (axisField(x, y, z) - rim) / (wide - rim)));
        return edge * t * t * (3 - 2 * t);
      };
      const { fork } = e.side;
      if (!fork) solid = carveSoft(solid, piece(common(half(face, scale(e.n, -1)), half(bend, scale(m, -1)), e.side.radius * 0.5)), soft);
      // The corner above is wide and lifts off the plane short of the bend; inside the rim the face stays truly flat.
      solid = carve(solid, meet(piece(half(face, scale(e.n, -1))), piece(tube(e.at, e.n, rim)), ...(fork ? [piece(half(add(e.at, scale(e.n, fork)), e.n))] : [])));
      // Only the half beyond the interface: the other half of that ellipsoid is this body's own knuckle.
      const { bulge, radius, depth } = e.across!;
      // A saddle rather than a hard-rimmed dish, softening with height so the blend cannot reach the flat face below.
      const beyondFace = half(e.at, e.n);
      const rising: Field = (x, y, z) => edge * Math.min(1, Math.max(0, beyondFace(x, y, z) / (edge * 1.5)));
      solid = carveSoft(solid, meet(piece(dome(bulge, e.n, radius + gap, depth + gap)), piece(half(e.at, scale(e.n, -1)))), rising);
    } else if (e.kind === 'seat') {
      solid = meet(solid, piece(half(face, e.n)));
      if (shell) shell = meet(shell, piece(half(face, e.n)));
    }
  }
  for (const { op, solid: shape } of shapes) if (op.last) solid = merge(solid, shape);
  // Only the walls are bored: the bar crosses the hollow in the open, where a bearing can hold it.
  const bores = ends.flatMap((e) => (e.sleeve ? [e.sleeve.bore] : []));
  if (bores.length) {
    shell ??= { ...solid, f: once(solid.f) };
    solid = carve(solid, ...bores);
  }
  return { solid: { ...solid, f: once(solid.f) }, lo, hi, size, blend, cell, pad, shell: shell?.f, bores: bores.map((b) => b.f) };
}
