/**
 * What makes an aerial robot fly, read off its joint names: rotors and propellers spin, control surfaces
 * deflect, and anything else (Ingenuity's legs) holds its pose. Ailerons or an elevator make a fixed wing.
 * Range says nothing here: every Techpod surface is continuous and Ingenuity's legs are unbounded.
 */
import { chainFrames } from '../chain/kinematics/frames';
import { limbQ } from '../chain/limbs/types';
import { type Vec3, cross, dot, norm, scale, sub } from '../math/linear/vec';
import type { MotionRobot } from '../motion/types';

export const ROTOR_NAME = /prop|rotor|blade/i;
export const SURFACE_NAME = /aileron|elevator|rudder|flap|elevon/i;

export type SurfaceRole = 'aileron' | 'elevator' | 'rudder' | 'flap';

export interface Rotor {
  joint: number;
  at: Vec3;
  /** Joint direction that turns it its own way round: neighbours and coaxial pairs turn opposite ways. */
  dir: number;
}

export interface Surface {
  joint: number;
  role: SurfaceRole;
  /** +1 on the left wing, -1 on the right, 0 on the centreline. */
  side: number;
  /** Joint angle sign that puts the trailing edge down (rudder: to the left). */
  sign: number;
}

export interface Airframe {
  kind: 'fixed-wing' | 'rotorcraft';
  rotors: Rotor[];
  surfaces: Surface[];
  forward: Vec3;
}

/** Stick positions: roll right, nose up, nose left, each -1..1; flaps 0..1. */
export interface Sticks {
  roll: number;
  pitch: number;
  yaw: number;
  flap: number;
}

/** Full deflection of each surface (rad). */
export const THROW: Record<SurfaceRole, number> = { aileron: 0.35, elevator: 0.3, rudder: 0.35, flap: 0.45 };

const UP: Vec3 = [0, 0, 1];

const roleOf = (name: string): SurfaceRole | null => {
  const n = name.toLowerCase();
  return n.includes('aileron') || n.includes('elevon') ? 'aileron' : n.includes('elevator') ? 'elevator' : n.includes('rudder') ? 'rudder' : n.includes('flap') ? 'flap' : null;
};

const mean = (ps: Vec3[]): Vec3 => scale(ps.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]), 1 / Math.max(ps.length, 1));

/** Where each joint sits and turns about, in the robot frame at q0. */
export function jointFrames(robot: MotionRobot, q0: number[]): Map<number, { at: Vec3; axis: Vec3 }> {
  const out = new Map<number, { at: Vec3; axis: Vec3 }>();
  for (const l of robot.limbs) {
    const f = chainFrames(l.chain, limbQ(l, q0));
    l.index.forEach((i, k) => out.has(i) || out.set(i, { at: f.origins[k], axis: f.axes[k] }));
  }
  return out;
}

export function airframeOf(robot: MotionRobot, q0: number[], forward: Vec3 = [1, 0, 0]): Airframe {
  const frames = jointFrames(robot, q0);
  const named = (re: RegExp) => robot.joints.flatMap((j, i) => (j.type === 'hinge' && re.test(j.name) && frames.has(i) ? [i] : []));
  const surfaceJoints = named(SURFACE_NAME).map((i) => ({ i, role: roleOf(robot.joints[i].name)! }));
  const wing = surfaceJoints.filter((s) => s.role === 'aileron' || s.role === 'flap').map((s) => frames.get(s.i)!.at);
  const tail = surfaceJoints.filter((s) => s.role === 'elevator' || s.role === 'rudder').map((s) => frames.get(s.i)!.at);
  // A tail sits behind the wing, whatever the model's own frame calls forward.
  if (wing.length && tail.length) {
    const d = sub(mean(wing), mean(tail));
    if (Math.hypot(d[0], d[1]) > 1e-3) forward = Math.abs(d[0]) >= Math.abs(d[1]) ? [Math.sign(d[0]), 0, 0] : [0, Math.sign(d[1]), 0];
  }
  const left = cross(UP, forward), back = scale(forward, -1);
  const all = [...frames.values()].map((f) => f.at);
  const centre = mean(all.length ? all : [[0, 0, 0]]);
  const surfaces: Surface[] = surfaceJoints.map(({ i, role }) => {
    const { at, axis } = frames.get(i)!;
    // Where a positive turn sends the trailing edge.
    const edge = cross(axis, back);
    const sign = role === 'rudder' ? Math.sign(dot(edge, left)) || 1 : -Math.sign(edge[2]) || 1;
    const lat = dot(sub(at, centre), left);
    return { joint: i, role, side: Math.abs(lat) < 0.05 * Math.max(norm(sub(at, centre)), 1e-3) ? 0 : Math.sign(lat), sign };
  });
  const spun = named(ROTOR_NAME).filter((i) => !surfaceJoints.some((s) => s.i === i));
  const hub = mean(spun.map((i) => frames.get(i)!.at));
  const spread = Math.max(0, ...spun.map((i) => Math.hypot(frames.get(i)!.at[0] - hub[0], frames.get(i)!.at[1] - hub[1])));
  // Round the hub by bearing, or bottom to top for a coaxial stack.
  const order = [...spun].sort((a, b) => {
    const [pa, pb] = [frames.get(a)!.at, frames.get(b)!.at];
    return spread > 1e-3 ? Math.atan2(pa[1] - hub[1], pa[0] - hub[0]) - Math.atan2(pb[1] - hub[1], pb[0] - hub[0]) : pa[2] - pb[2];
  });
  const rotors: Rotor[] = spun.map((i) => {
    const { at, axis } = frames.get(i)!;
    const ref = Math.abs(dot(axis, UP)) > 0.5 ? UP : forward;
    const way = order.indexOf(i) % 2 ? -1 : 1;
    return { joint: i, at, dir: way * (Math.sign(dot(axis, ref)) || 1) };
  });
  const fixed = surfaces.some((s) => s.role === 'aileron' || s.role === 'elevator');
  return { kind: fixed ? 'fixed-wing' : 'rotorcraft', rotors, surfaces, forward };
}

/** Whether there is anything to fly with. */
export const flies = (a: Airframe) => a.rotors.length > 0 || a.surfaces.length > 0;

export function surfaceAngle(s: Surface, c: Sticks): number {
  const t = THROW[s.role];
  const clamp = (v: number) => Math.min(Math.max(v, -1), 1);
  if (s.role === 'aileron') return s.sign * t * clamp(s.side * c.roll);
  if (s.role === 'elevator') return -s.sign * t * clamp(c.pitch);
  if (s.role === 'rudder') return s.sign * t * clamp(c.yaw);
  return s.sign * t * Math.min(Math.max(c.flap, 0), 1);
}

/** The pose for this frame: rotors at their angles (rad turned so far), surfaces at the sticks, the rest at q0. */
export function airframePose(a: Airframe, q0: number[], turned: number, c: Sticks): number[] {
  const q = [...q0];
  for (const r of a.rotors) q[r.joint] = q0[r.joint] + r.dir * turned;
  for (const s of a.surfaces) q[s.joint] = q0[s.joint] + surfaceAngle(s, c);
  return q;
}

/** How fast a rotor is drawn turning (rad/s) at a share of full power: real rpm would strobe at 60 frames a second. */
export function shownRate(power: number): number {
  const p = Math.min(Math.max(power, 0), 1), on = Math.min(p / 0.15, 1);
  return (12 + 28 * p) * on * on * (3 - 2 * on);
}

/** Readable names for a surface's limb: "Left aileron", "Elevator". */
export function surfaceLabel(name: string, side: string | null): string | null {
  const role = roleOf(name);
  if (!role) return null;
  return side === 'left' || side === 'right' ? `${side[0].toUpperCase()}${side.slice(1)} ${role}` : role[0].toUpperCase() + role.slice(1);
}
