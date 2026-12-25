/** Turning bones: from the way two directions point as the body is modelled to the way they point now. */
import * as THREE from 'three';

/** A place and a turn, in the frame of the person. */
export interface Place {
  p: THREE.Vector3;
  q: THREE.Quaternion;
}

export const place = (): Place => ({ p: new THREE.Vector3(), q: new THREE.Quaternion() });

const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), m = new THREE.Matrix4(), from = new THREE.Quaternion();

/** The turn that brings x to `along` and y as near to `side` as it goes. */
export function facing(q: THREE.Quaternion, along: THREE.Vector3, side: THREE.Vector3): THREE.Quaternion {
  x.copy(along).normalize();
  z.crossVectors(x, side).normalize();
  y.crossVectors(z, x);
  return q.setFromRotationMatrix(m.makeBasis(x, y, z));
}

/** The turn that brings the directions a bone was modelled with to those it has now. */
export function turn(q: THREE.Quaternion, alongThen: THREE.Vector3, sideThen: THREE.Vector3, along: THREE.Vector3, side: THREE.Vector3): THREE.Quaternion {
  facing(from, alongThen, sideThen).invert();
  return facing(q, along, side).multiply(from);
}

/** Half way between two turns. */
export const halfway = (q: THREE.Quaternion, a: THREE.Quaternion, b: THREE.Quaternion): THREE.Quaternion => q.copy(a).slerp(b, 0.5);

const e = new THREE.Euler();
/** Leaning ahead, to the left and turning to the left, in radians, in that order seen from the parent. */
export const lean = (q: THREE.Quaternion, ahead: number, left: number, round: number): THREE.Quaternion => q.setFromEuler(e.set(-left, ahead, round, 'ZYX'));

/** The other side of the body: y the other way. */
export function mirror({ p, q }: Place): void {
  p.y = -p.y;
  q.set(-q.x, q.y, -q.z, q.w);
}

/** Takes out of `side` what goes along the line from `a` to `b`: a limb keeps its front in the plane it bends in, however far it does. */
export function square(side: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3): THREE.Vector3 {
  d.subVectors(b, a);
  return side.addScaledVector(d, -side.dot(d) / d.lengthSq());
}

const d = new THREE.Vector3(), across = new THREE.Vector3();
/** Where the middle joint of a limb goes that reaches from `a` to `b`, bent toward `pole`; `b` is drawn in when it is out of reach. */
export function bent(joint: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, pole: THREE.Vector3, upper: number, lower: number): THREE.Vector3 {
  d.subVectors(b, a);
  const far = Math.min(Math.max(d.length(), Math.abs(upper - lower) + 1e-3), (upper + lower) * 0.9995);
  d.normalize();
  b.copy(a).addScaledVector(d, far);
  const along = (upper * upper + far * far - lower * lower) / (2 * far), out = Math.sqrt(Math.max(upper * upper - along * along, 0));
  across.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
  return joint.copy(a).addScaledVector(d, along).addScaledVector(across, out);
}
