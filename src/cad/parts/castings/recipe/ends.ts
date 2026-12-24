/** Where a body ends on its joints: at a flat seat, in a knuckle, or in the guide a bar slides through. */
import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../../../core/math/linear/vec';
import { type Field, block, drum, half } from '../field/primitives';
import { type Solid, meet, merge, piece } from '../field/solid';
import type { Joint, Plan, Side } from '../plan/types';
import { type Bound, crispDrum } from './shapes';

/** Where a body ends on a joint. `n` points out of the body, across the interface. */
export interface End {
  kind: 'seat' | 'knuckle' | 'guide' | 'free';
  at: Vec3;
  n: Vec3;
  side: Side;
  bulge: Vec3;
  /** The knuckle across the interface. Round about the axis, so this is also what it sweeps at any angle. */
  across?: { bulge: Vec3; radius: number; depth: number };
  /** What a guide adds to the body, the hole the bar sweeps through it over its whole stroke, and how far it reaches. */
  sleeve?: { form: Field; bore: Solid; bound: Bound };
}

/** The six planes of a square prism `w` in half width, between two points on a slide's axis. */
function prism(j: Joint, y0: number, y1: number, w: number): Field[] {
  const a = add(j.origin, scale(j.axis, y0)), b = add(j.origin, scale(j.axis, y1));
  const u = normalize(j.slide!.side), v = cross(j.axis, u);
  return [...[u, scale(u, -1), v, scale(v, -1)].map((n) => half(add(a, scale(n, w)), n)), half(a, scale(j.axis, -1)), half(b, j.axis)];
}

/** The slot a rack runs through, from the bar's axis out along `side`. */
function keyway(j: Joint, y0: number, y1: number, u: number, w: number): Solid {
  const a = add(j.origin, scale(j.axis, y0)), b = add(j.origin, scale(j.axis, y1));
  const n = normalize(j.slide!.side), v = cross(j.axis, n);
  return meet(...[half(add(a, scale(n, u)), n), half(a, scale(n, -1)), half(add(a, scale(v, w)), v), half(sub(a, scale(v, w)), scale(v, -1)), half(a, scale(j.axis, -1)), half(b, j.axis)].map((f) => piece(f)));
}

function slideEnd(j: Joint, role: 'parent' | 'child', gap: number): End {
  const s = j.slide!;
  const on = (y: number) => add(j.origin, scale(j.axis, y));
  const side = j[role];
  if (role === (s.form === 'rail' ? 'parent' : 'child')) {
    const at = on(s.form === 'rail' ? s.bar[s.foot] : s.bar[1]);
    return { kind: 'seat', at, n: scale(j.axis, s.form === 'rail' && !s.foot ? 1 : -1), side, bulge: at };
  }
  const [g0, g1] = s.guide;
  const at = on((g0 + g1) / 2);
  const round = s.outer * 0.1;
  const sleeve = s.square ? block(prism(j, g0, g1, s.outer), round) : drum(on(g0), on(g1), s.outer, round);
  const d = s.drive;
  const pod = d && drum(add(on(d.span[0]), scale(s.side, d.wormAt)), add(on(d.span[1]), scale(s.side, d.wormAt)), d.pod, d.pod * 0.2);
  const form: Field = pod ? (x, y, z) => Math.min(sleeve(x, y, z), pod(x, y, z)) : sleeve;
  // A rail moves back through its carriage as the carriage goes forward; a quill sweeps through its guide as it is.
  const [lo, hi] = s.stroke;
  const [from, to] = s.form === 'rail' ? [s.bar[0] - hi, s.bar[1] - lo] : [s.bar[0] + lo, s.bar[1] + hi];
  const hole = s.square ? meet(...prism(j, from - gap, to + gap, s.r + gap).map((f) => piece(f))) : crispDrum(on(from - gap), on(to + gap), s.r + gap);
  const bore = d ? merge(hole, keyway(j, from - gap, to + gap, s.r + d.rack + gap, d.rackWidth + gap)) : hole;
  const reach = Math.hypot((g1 - g0) / 2, s.outer * (s.square ? Math.SQRT2 : 1));
  // The pod can run past the guide's own ends.
  const r = d ? Math.max(reach, Math.hypot(Math.max(Math.abs(d.span[0] - (g0 + g1) / 2), Math.abs(d.span[1] - (g0 + g1) / 2)), d.wormAt + d.pod)) : reach;
  return { kind: 'guide', at, n: j.axis, side, bulge: at, sleeve: { form, bore, bound: { at, r } } };
}

export const endOn = (j: Joint, role: 'parent' | 'child', gap = 0): End => {
  if (j.kind === 'slide') return slideEnd(j, role, gap);
  const side = j[role];
  const other = j[role === 'parent' ? 'child' : 'parent'];
  const n = role === 'parent' ? j.axis : scale(j.axis, -1);
  return {
    kind: j.kind === 'hinge' ? 'knuckle' : j.kind === 'roll' ? 'seat' : 'free',
    at: add(j.origin, scale(j.axis, j.plane)),
    n,
    side,
    bulge: add(j.origin, scale(j.axis, side.centre)),
    across: j.kind === 'hinge' ? { bulge: add(j.origin, scale(j.axis, other.centre)), radius: other.radius, depth: other.depth } : undefined,
  };
};

/** Radius of a body's section where it meets the interface. */
export function faceRadius(e: End): number {
  if (e.kind !== 'knuckle') return e.side.radius;
  const off = dot(sub(e.at, e.bulge), e.n) / e.side.depth;
  return e.side.radius * Math.sqrt(Math.max(0.04, 1 - off * off));
}

export const bodyEnds = (plan: Plan, k: number): End[] => {
  const ends: End[] = [];
  if (k >= 0 && plan.joints[k].kind !== 'virtual') ends.push(endOn(plan.joints[k], 'child', plan.gap));
  if (k + 1 < plan.joints.length) {
    if (!plan.joints[k + 1].slide?.free) ends.push(endOn(plan.joints[k + 1], 'parent', plan.gap));
  } else if (k >= 0 && !plan.bare) {
    const { at, normal, radius } = plan.flange;
    ends.push({ kind: 'seat', at, n: normal, side: { radius, depth: 0, centre: 0, waist: radius }, bulge: at });
  }
  return ends;
};
