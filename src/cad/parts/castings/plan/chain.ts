/**
 * Where a chain's bodies meet. A revolute joint is a flat interface on its axis with the parent on one side
 * and the child on the other, so the two cannot touch at any angle of that joint. Coordinates are the zero pose,
 * where every chain frame is a pure translation.
 */
import { type Vec3, add, dot, norm, normalize, scale } from '../../../../core/math/linear/vec';
import type { JointDesign, SideDesign } from '../../../../core/robot/schema/design/joint';
import type { RobotSpec } from '../../../../core/robot/schema/types';
import { moduleRadius } from '../../types';
import { guideWidth, planSlide } from './slide';
import type { Joint, Plan, Side } from './types';

const isZero = (v: Vec3) => norm(v) < 1e-9;
const firstOf = (list: Vec3[]) => list.find((v) => !isZero(v)) ?? null;

function side(d: SideDesign | undefined, jd: JointDesign | undefined, radius: number, plane: number): Side {
  const r = d?.radius ?? jd?.radius ?? radius;
  return { radius: r, depth: d?.depth ?? r * 1.15, centre: d?.centre ?? plane, waist: d?.waist ?? r * 0.8, ...(d?.fork ? { fork: d.fork } : {}) };
}

export function planChain(spec: RobotSpec): Plan {
  const { links } = spec;
  const offsets = links.map((l) => l.offset);
  const radii = links.map(moduleRadius);
  const joints: Joint[] = [];
  let origin: Vec3 = [...spec.base];
  links.forEach((link, k) => {
    const out = firstOf([...offsets.slice(k), spec.tool]) ?? link.axis;
    const dir = normalize(out);
    const a = link.axis;
    const jd = spec.design?.joints?.[link.name];
    const prev = joints[k - 1];
    const coincident = k > 0 && isZero(offsets[k - 1]);
    let kind: Joint['kind'] = jd?.virtual || jd?.pin ? 'virtual' : link.joint === 'prismatic' ? 'slide' : link.joint !== 'revolute' ? 'module' : jd?.roll || (!jd?.hinge && Math.abs(dot(a, dir)) >= 0.7) ? 'roll' : 'hinge';
    let axis: Vec3 = a;
    let plane = 0;
    const length = norm(firstOf(offsets.slice(k)) ?? [0, 0, 0]);
    if (kind === 'roll') {
      axis = scale(a, Math.sign(dot(a, dir)) || 1);
      const lastRadius = k > 0 ? radii[k - 1] : 0;
      const nextRadius = k + 1 < links.length ? radii[k + 1] : radii[k] * 0.5;
      if (k === 0) plane = length * 0.42;
      else if (coincident) plane = Math.min(Math.max(length * 0.49, lastRadius * 1.25), Math.max(length - nextRadius * 1.25, length * 0.5));
      else {
        const along = Math.abs(dot(a, normalize(firstOf(offsets.slice(0, k).reverse()) ?? a))) >= 0.7;
        plane = along ? 0 : lastRadius * 1.05;
      }
    } else if (kind === 'hinge') {
      const across = dot(a, offsets[k]);
      if (Math.abs(across) > radii[k] * 0.25) {
        axis = scale(a, Math.sign(across));
        plane = across / 2;
      } else if (prev?.kind === 'hinge' && Math.abs(dot(prev.axis, a)) > 0.9) {
        axis = scale(prev.axis, -1);
      }
    }
    if (jd?.flip) axis = scale(axis, -1);
    plane = jd?.seat ?? plane;
    const radius = kind === 'slide' ? guideWidth(jd?.slide, radii[k]) : radii[k];
    joints.push({
      index: k, link, kind, origin, axis, plane,
      parent: side(jd?.parent, jd, radius, plane),
      child: side(jd?.child, jd, radius, plane),
      drive: jd?.drive,
    });
    origin = add(origin, offsets[k]);
  });
  const last = links[links.length - 1];
  const normal = normalize(firstOf([last.offset, spec.tool]) ?? last.axis);
  const end = joints[joints.length - 1];
  const gap = Math.min(0.003, Math.max(0.0008, Math.min(...radii) * 0.03));
  // A roll seated close past a hinge turns right beside its knuckle, which has to fit short of the seat. Only clearance at the zero pose would otherwise keep them apart.
  joints.forEach((j, k) => {
    const hinge = joints[k - 1];
    if (j.kind !== 'roll' || hinge?.kind !== 'hinge' || !isZero(offsets[k - 1]) || spec.design?.joints?.[hinge.link.name]) return;
    const fits = Math.max(j.plane - gap, 0.006) * 0.9;
    if (fits >= hinge.parent.radius) return;
    hinge.parent = side(undefined, undefined, fits, hinge.plane);
    hinge.child = side(undefined, undefined, fits, hinge.plane);
  });
  joints.forEach((j, k) => {
    if (j.kind !== 'slide') return;
    const after = joints[k + 1];
    j.slide = planSlide(j, joints[k - 1], after ? add(after.origin, scale(after.axis, after.plane)) : origin, spec.design?.joints?.[j.link.name]?.slide, gap);
  });
  return {
    joints,
    flange: { at: origin, normal, radius: end.child.radius * 0.85 },
    bare: !!spec.design?.bare,
    gap,
  };
}
