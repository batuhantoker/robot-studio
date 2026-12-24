/** The craft Pilot flies: which robots can fly and what moves on them, and the size of one in its own frame. */
import * as THREE from 'three';
import { type Airframe, airframeOf, flies } from '../../../../core/flight/airframe';
import type { Vec3 } from '../../../../core/math/linear/vec';
import { lowestSolidZ, solidBox } from '../../../../cad/common/lowest';
import { bodyFor } from '../../../robots/body';
import type { RobotSession } from '../../../robots/session';

const frames = new WeakMap<RobotSession, Airframe>();

export function airframeFor(s: RobotSession): Airframe {
  let a = frames.get(s);
  if (!a) frames.set(s, (a = airframeOf(s, s.home, bodyFor(s).forward)));
  return a;
}

/** An aerial robot with rotors or control surfaces to fly with. */
export const canFly = (s: RobotSession): boolean => s.category === 'aerial' && flies(airframeFor(s));

/** A craft in its own frame: bounding centre, lowest point, span, radius, nose heading and the point just ahead of the nose. */
export interface CraftBody {
  wing: boolean;
  centre: Vec3;
  low: number;
  span: number;
  radius: number;
  nose: number;
  noseTip: Vec3;
}

/** Size up the craft as it stands, in its own frame. */
export function measureCraft(s: RobotSession, frame: Airframe, overlay: THREE.Object3D): CraftBody {
  overlay.updateWorldMatrix(true, false);
  const origin = overlay.localToWorld(new THREE.Vector3());
  const box = solidBox(s.assembly.root);
  const c = box.getCenter(new THREE.Vector3()).sub(origin), size = box.getSize(new THREE.Vector3());
  const low = lowestSolidZ(s.assembly.root) - origin.z;
  const span = Math.max(size.x, size.y, 0.05);
  const radius = Math.max(size.length() / 2, 0.03);
  const f = frame.forward;
  const nose = Math.atan2(f[1], f[0]);
  const reach = Math.max(...[box.min, box.max].flatMap((a) => [box.min, box.max].map((b) => f[0] * (a.x - origin.x) + f[1] * (b.y - origin.y))));
  const noseTip: Vec3 = [f[0] * (reach + 0.04 * radius), f[1] * (reach + 0.04 * radius), c.z];
  return { wing: frame.kind === 'fixed-wing', centre: [c.x, c.y, c.z], low, span, radius, nose, noseTip };
}
