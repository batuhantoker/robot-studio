/** People to watch in tests: where a point of their skin or a joint is, and somebody who walks a while. */
import * as THREE from 'three';
import { type PersonMemory, standing } from '@/core/site/people/person';
import type { Drawing } from '@/scene/site/drawing';
import { drawPerson } from '@/scene/site/people/person';

export const DT = 1 / 60;

export class Watched {
  readonly mesh: THREE.SkinnedMesh;
  readonly drawing: Drawing<PersonMemory>;
  /** The points under each shoe, and those of its lowest 3 cm, left first. */
  readonly soles: number[][];
  readonly rims: number[][];
  time = 0;

  constructor(look: number, readonly m: PersonMemory = standing()) {
    this.drawing = drawPerson({ look });
    this.mesh = this.drawing.group.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;
    const at = this.mesh.geometry.getAttribute('position'), under = (z: number): number[][] => [1, -1].map((side) => Array.from({ length: at.count }, (_, i) => i).filter((i) => at.getZ(i) < z && at.getY(i) * side > 0));
    this.soles = under(0.0045);
    this.rims = under(0.03);
  }

  /** On by so many seconds, frame by frame; `each` sees every frame, or every so many when the clock runs faster. */
  go(seconds: number, change: (m: PersonMemory) => void = () => {}, each: () => void = () => {}, every = 1): this {
    for (let i = 1; i <= Math.round(seconds / DT); i++) {
      this.time += DT;
      this.m.since += DT;
      change(this.m);
      if (i % every) continue;
      this.pose();
      each();
    }
    return this;
  }

  pose(): void {
    this.drawing.pose!(this.m, this.time);
    this.drawing.group.updateMatrixWorld(true);
    this.mesh.skeleton.update();
  }

  /** A point of the skin, where it is now. */
  skin(i: number, to = new THREE.Vector3()): THREE.Vector3 {
    to.fromBufferAttribute(this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute, i);
    return this.mesh.applyBoneTransform(i, to).applyMatrix4(this.mesh.matrixWorld);
  }

  bone(name: string): THREE.Bone {
    return this.mesh.skeleton.bones.find((b) => b.name === name)!;
  }

  /** Where a joint is, in the frame of the person. */
  joint(name: string): THREE.Vector3 {
    return this.bone(name).position.clone();
  }

  /** How far a limb is bent at its middle joint, in degrees. */
  bent(a: string, joint: string, b: string): number {
    const o = this.joint(joint);
    return 180 - THREE.MathUtils.radToDeg(this.joint(a).sub(o).angleTo(this.joint(b).sub(o)));
  }
}

/** Goes toward a speed (m/s) as people do, on a curve of `turn` radians a metre. */
export const walks = (speed: number, turn = 0) => (m: PersonMemory): void => {
  m.speed += Math.min(Math.max(speed - m.speed, -2 * DT), 1.5 * DT);
  const does = m.speed > 0 ? 'walks' : 'stands';
  if (does !== m.does) m.since = 0;
  m.does = does;
  const by = m.speed * DT, yaw = m.at.yaw + turn * by;
  m.at = { x: m.at.x + Math.cos(yaw) * by, y: m.at.y + Math.sin(yaw) * by, yaw };
  m.walked += by;
};

/** The furthest a point of a shoe moves while it is on the floor, the lowest one gets, and the frames with no foot down. */
export function soles(w: Watched): { each: () => void; slid: number; low: number; hovers: number } {
  const down = new Map<number, THREE.Vector3>(), v = new THREE.Vector3(), seen = { each: () => {}, slid: 0, low: 0, hovers: 0 };
  seen.each = () => {
    let on = false;
    for (const i of w.soles.flat()) {
      w.skin(i, v);
      seen.low = Math.min(seen.low, v.z);
      const was = down.get(i);
      if (v.z >= 0.004) down.delete(i);
      else {
        on = true;
        if (was) seen.slid = Math.max(seen.slid, Math.hypot(v.x - was.x, v.y - was.y));
        else down.set(i, v.clone());
      }
    }
    if (!on) seen.hovers++;
  };
  return seen;
}

/** A shoe is at least so high all along (m), and these are the ways one is looked at from. */
const HIGH = 0.06, WAYS = Array.from({ length: 24 }, (_, i) => [Math.cos((i * Math.PI) / 12), Math.sin((i * Math.PI) / 12)]);

/** How deep one shoe is inside the other, seen from above (m). */
export function through(w: Watched): number {
  const shoes = w.rims.map((points) => points.map((i) => w.skin(i))), ends = shoes.map((points) => WAYS.map(([x, y]) => Math.max(...points.map((p) => p.x * x + p.y * y))));
  return Math.max(0, ...shoes.flatMap((points, n) => {
    const floor = Math.min(...shoes[1 - n].map((p) => p.z));
    return points.filter((p) => p.z >= floor && p.z < floor + HIGH).map((p) => Math.min(...WAYS.map(([x, y], i) => ends[1 - n][i] - p.x * x - p.y * y)));
  }));
}
