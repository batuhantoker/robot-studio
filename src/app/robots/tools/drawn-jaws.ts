/** The jaws of a gripper as they are drawn: which meshes move as it opens, how far each side reaches in between, and where they meet a part. */
import * as THREE from 'three';
import { solids, vertexArray } from '../../../cad/common/lowest';
import { chainFrames } from '../../../core/chain/kinematics/frames';
import { limbQ } from '../../../core/chain/limbs/types';
import { matVec } from '../../../core/math/linear/mat3';
import { add, scale } from '../../../core/math/linear/vec';
import { type RobotSession, pose } from '../session';

/** What lies between the jaws, in the tool's frame from the tool point (m): x across the jaws, y along the pads, z the way the tool points. */
export interface Section {
  z: [number, number];
  /** How far it reaches to either side of its middle, in strips. */
  strips: { y: [number, number]; half: number }[];
}

export interface DrawnJaws {
  /** Whether each side has a jaw that moves. */
  moving: [boolean, boolean];
  /** Where the middle of the part is, along x, when it lies against the left jaw and when against the right one; a side without a joint counts too. */
  room(gap: number, part: Section): [left: number, right: number];
  /** The opening at which they lie on both sides of the part, and where its middle is then. Leaves them there. */
  meet(part: Section): { gap: number; middle: number };
}

/** Meshes that come no nearer to the tool point than this (m) are left out. */
const NEAR = 0.3;
/** What moves less than this (m) from shut to open stays where it is. */
const STILL = 1e-5;
/** Jaws this near a part (m) lie on it, and the most tries to get there. */
const TOUCH = 5e-5;
const TRIES = 9;

/** The tool's frame in the robot's: x across the jaws, z the way it points, from its working end. */
function toolFrame(s: RobotSession, limb: number, q: number[]): THREE.Matrix4 {
  const l = s.limbs[limb], T = chainFrames(l.chain, limbQ(l, q)).tip, { approach, side, beyond } = s.rigs[limb]!.tool;
  const z = new THREE.Vector3(...matVec(T.R, approach)).normalize(), x = new THREE.Vector3(...matVec(T.R, side));
  x.addScaledVector(z, -x.dot(z)).normalize();
  return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(...add(T.p, matVec(T.R, scale(approach, beyond))));
}

/** What is left of a polygon on the `up` side of `at`. */
const cut = (poly: THREE.Vector3[], axis: 'y' | 'z', at: number, up: 1 | -1) => poly.flatMap((a, i) => {
  const b = poly[(i + 1) % poly.length], from = up * (a[axis] - at), to = up * (b[axis] - at);
  const edge = from * to < 0 ? [a.clone().lerp(b, from / (from - to))] : [];
  return from >= 0 ? [a, ...edge] : edge;
});

/** Where a mesh keeps the middle of the part, from the left (`up` 1) or from the right; `m` takes it into the tool's frame. */
function reach(mesh: THREE.Mesh, m: THREE.Matrix4, { strips, z }: Section, up: 1 | -1): number {
  const { array, stride, offset, count } = vertexArray(mesh), { index } = mesh.geometry, t = [0, 1, 2].map(() => new THREE.Vector3());
  let far = -Infinity;
  for (let i = 0; i < (index?.count ?? count); i += 3) {
    t.forEach((v, c) => v.fromArray(array, offset + (index ? index.getX(i + c) : i + c) * stride).applyMatrix4(m));
    const [a, b, c] = t, x = Math.max(up * a.x, up * b.x, up * c.x), [low, high] = [Math.min(a.y, b.y, c.y), Math.max(a.y, b.y, c.y)];
    if (Math.max(a.z, b.z, c.z) < z[0] || Math.min(a.z, b.z, c.z) > z[1]) continue;
    for (const { y, half } of strips) {
      if (x + half <= far || high < y[0] || low > y[1]) continue;
      for (const v of cut(cut(cut(cut(t, 'y', y[0], 1), 'y', y[1], -1), 'z', z[0], 1), 'z', z[1], -1)) far = Math.max(far, up * v.x + half);
    }
  }
  return up * far;
}

/** The jaws on a limb, with the robot posed at `q`. */
export function drawnJaws(s: RobotSession, limb: number, q = s.home): DrawnJaws {
  const grip = s.rigs[limb]!.grip!, { root } = s.assembly, toTool = new THREE.Matrix4(), meshes = solids(root).map((part) => part.mesh);
  const open = (gap: number) => {
    grip.set(gap);
    pose(s, q, 0);
    root.updateMatrixWorld(true);
    toTool.multiplyMatrices(root.matrixWorld, toolFrame(s, limb, q)).invert();
  };
  const ball = ({ geometry, matrixWorld }: THREE.Mesh) => {
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    return geometry.boundingSphere!.clone().applyMatrix4(matrixWorld).applyMatrix4(toTool);
  };
  const [shut, wide] = [grip.min, grip.max].map((gap) => (open(gap), meshes.map(ball)));
  const near = meshes.flatMap((mesh, i) => (shut[i].center.length() - shut[i].radius < NEAR ? [{ mesh, way: wide[i].center.x - shut[i].center.x }] : []));
  const [left, right, still] = [near.filter((n) => n.way < -STILL), near.filter((n) => n.way > STILL), near.filter((n) => Math.abs(n.way) <= STILL)];

  const jaws: DrawnJaws = {
    moving: [left.length > 0, right.length > 0],
    room(gap, part) {
      open(gap);
      const of = (side: typeof near, up: 1 | -1) => (side.length ? side : still).map(({ mesh }) => reach(mesh, toTool.clone().multiply(mesh.matrixWorld), part, up));
      return [Math.max(...of(left, 1)), Math.min(...of(right, -1))];
    },
    meet(part) {
      const { min, max, still: at } = grip, half = Math.max(...part.strips.map((s) => s.half)), size = THREE.MathUtils.clamp(2 * half, min, max);
      let [lo, hi, gap] = [min, max, size], was: [gap: number, air: number] | null = null;
      for (let k = 1; ; k++) {
        const [l, r] = jaws.room(gap, part), from = at === undefined ? l : at + half, air = r - from;
        // Hidden jaws are as far open as the grip says.
        if (!Number.isFinite(air)) return { gap: size, middle: at === undefined ? 0 : at + half };
        if (Math.abs(air) < TOUCH || hi - lo < TOUCH || k === TRIES) return { gap, middle: (r + from) / 2 };
        if (air > 0) hi = gap;
        else lo = gap;
        const slope = was ? (air - was[1]) / (gap - was[0]) : 1, next = gap - air / slope;
        was = [gap, air];
        gap = next > lo && next < hi ? next : (lo + hi) / 2;
      }
    },
  };
  return jaws;
}
