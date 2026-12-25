/** How a loose part comes to lie in the tool that takes it: jaws and fingers push it square and central, cups and poles draw its top flat against them. */
import * as THREE from 'three';
import type { GripControl } from '../../../../../cad/parts/effectors/types';
import type { ToolGeometry } from '../../../../../core/task/types';
import type { DrawnJaws, Section } from '../../../../robots/tools/drawn-jaws';
import { jawAxes, reaching } from './straddle';

export interface Fit {
  /** Opening at which the tool holds the part (m). */
  gap: number;
  /** Lay the part, while it is `held`, as jaws this far open have pushed it. Pairs of fingers each stop at its width. */
  pushed(gap: number, held: boolean): void;
}

/** One pair of jaws, or three fingers that move as one: how far they push the part, and how wide it is between them. */
interface Push {
  by: THREE.Vector3;
  width: number;
  share(gap: number): number;
}

const { clamp } = THREE.MathUtils;
/** How much of a block Pick & place has past the tips, by its height and by its width. */
const PAST = 0.75, DEEP = 0.86;
/** A round part is measured in so many. */
const STRIPS = 15;

/** What a part measures along its own axes. */
export function ownBox(o: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3(), piece = new THREE.Box3(), m = new THREE.Matrix4();
  o.updateWorldMatrix(true, true);
  const toOwn = o.matrixWorld.clone().invert();
  o.traverse((n) => {
    const { isMesh, geometry, matrixWorld } = n as THREE.Mesh;
    if (!isMesh) return;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    box.union(piece.copy(geometry.boundingBox!).applyMatrix4(m.multiplyMatrices(toOwn, matrixWorld)));
  });
  return box;
}

/**
 * `part` already rides in the frame `tool` is given in, with the jaws `open` far; null for a tool that holds it as it lies.
 * A hand only gets near a part, so it also draws it `into` its middle, square to it. `jaws` that swing say where they meet it.
 */
export function fitPart(part: THREE.Object3D, grip: GripControl, tool: ToolGeometry, open: number, into = false, jaws?: Pick<DrawnJaws, 'meet'>): Fit | null {
  const { takes, min, max, still, deep = Infinity } = grip;
  if (!takes) return null;
  const down = new THREE.Vector3(...tool.approach).normalize(), top = takes === 'top', axes = top ? [down] : jawAxes(grip, tool);
  const middle = ownBox(part).getCenter(new THREE.Vector3());
  const q0 = part.quaternion.clone(), at = middle.clone().applyQuaternion(q0).add(part.position);
  /** How far it reaches from its middle, turned by `q`. */
  const reach = (axis: THREE.Vector3, q: THREE.Quaternion) => reaching(part, axis.clone().applyQuaternion(q.clone().invert())) - middle.dot(axis.clone().applyQuaternion(q.clone().invert()));
  const half = (axis: THREE.Vector3, q: THREE.Quaternion) => (reach(axis, q) + reach(axis.clone().negate(), q)) / 2;
  /** `q` with the least turn that brings a face of the part square to `axis`. */
  const squared = (q: THREE.Quaternion, axis: THREE.Vector3) => {
    const faces = [0, 1, 2].map((k) => new THREE.Vector3().setComponent(k, 1).applyQuaternion(q));
    const nearest = faces.reduce((best, f) => (Math.abs(f.dot(axis)) > Math.abs(best.dot(axis)) ? f : best));
    return new THREE.Quaternion().setFromUnitVectors(nearest.multiplyScalar(Math.sign(nearest.dot(axis))), axis).multiply(q);
  };
  const level = squared(q0, axes[0]), q1 = into && !top ? squared(level, down) : level;
  const off = (axis: THREE.Vector3) => at.dot(axis) - tool.beyond * down.dot(axis);
  const side = new THREE.Vector3(...tool.side).normalize(), along = down.clone().cross(side), h = half(down, q1);
  /** Where a hand draws the part's middle to, past its tips. */
  const inside = h - Math.min(2 * PAST * h, DEEP * clamp(2 * half(axes[0], q1), min, max), deep);
  /** Strips of a part along the pads, `y` where its middle is: a round one narrows to its ends. */
  const strips = (size: number, y: number): Section['strips'] => {
    const long = half(along, q1), corner = half(side.clone().add(along), q1), round = corner < 0.85 * (size + long), n = round ? STRIPS : 1;
    return Array.from({ length: n }, (_, k) => {
      const [a, b] = [k, k + 1].map((i) => (2 * i) / n - 1), near = a * b < 0 ? 0 : Math.min(Math.abs(a), Math.abs(b));
      return { y: [y + a * long, y + b * long], half: round ? size * Math.sqrt(1 - near ** 2) : size };
    });
  };
  // Jaws meet a part that lies askew or off the middle before they are down to its width.
  const sharing = (meets: number, width: number) => (now: number) => (meets - width > 1e-9 ? clamp((meets - now) / (meets - width), 0, 1) : 1);
  const pair = (axis: THREE.Vector3): Push => {
    const size = half(axis, q1), [y, z] = into ? [0, inside] : [off(along), off(down)];
    const { gap: width, middle: to } = jaws?.meet({ z: [z - h, z + h], strips: strips(size, y) })
      ?? { gap: top ? min : clamp(2 * size, min, max), middle: top ? size : still === undefined ? 0 : still + size };
    const meets = still === undefined ? 2 * (Math.abs(off(axis)) + half(axis, q0)) : off(axis) + half(axis, q0) - still;
    return { by: axis.clone().multiplyScalar(to - off(axis)), width, share: sharing(top ? open : Math.min(open, meets), width) };
  };
  /** Three fingers stop where all of them touch, which is seldom with the part's middle on the tool's. */
  const three = (): Push => {
    const width = clamp((2 / 3) * axes.reduce((sum, a) => sum + reach(a, q1), 0), min, max), by = new THREE.Vector3();
    for (const a of axes) by.addScaledVector(a, -(2 / 3) * (reach(a, q1) + off(a)));
    return { by, width, share: sharing(Math.min(open, 2 * Math.max(...axes.map((a) => reach(a, q0) + off(a)))), width) };
  };
  const pushes = takes === 'three' ? [three()] : axes.map(pair), [{ share }] = pushes;
  if (jaws) grip.set(open);
  if (into) {
    for (const a of top ? [side, along] : takes === 'sides' ? [along, down] : [down]) {
      pushes.push({ by: a.clone().multiplyScalar((a === down ? inside : 0) - off(a)), width: Infinity, share });
    }
  }
  return {
    gap: Math.min(...pushes.map((p) => p.width)),
    pushed(now, held) {
      if (takes === 'around') grip.set(Math.max(now, pushes[0].width), Math.max(now, pushes[1].width));
      if (!held) return;
      part.quaternion.slerpQuaternions(q0, q1, pushes[0].share(now));
      part.position.copy(middle).applyQuaternion(part.quaternion).negate().add(at);
      for (const p of pushes) part.position.addScaledVector(p.by, p.share(now));
    },
  };
}
