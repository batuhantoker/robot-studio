/** Soft fingers: hollow silicone ribs along a smooth inner face, which bend together into one arc. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type PartOptions, tag } from '../../common/part';
import { block } from './blocks';

const RIBS = 10;
/** How much of its width a finger still has at its tip. */
const TAPER = 0.62;
/** The most a finger can bend from root to tip (rad). */
const CURL = 2.2;

export interface FingerShape {
  /** From the tool's middle to a finger's inner face at its root (m). */
  root: number;
  long: number;
  /** How far the root leans outwards (rad). */
  lean: number;
}

export interface FingerPlan extends FingerShape {
  /** Where the roots are along the approach (m). */
  from: number;
  /** The unit the ribs are drawn in (m). */
  s: number;
}

/** A point of the inner face, `along` of the way to the tip: out from the root, down from it, and how far it leans outwards. */
function onArc({ lean, long }: FingerShape, bend: number, along: number): { out: number; down: number; turn: number } {
  const turn = lean - bend * along;
  if (Math.abs(bend) < 1e-6) return { out: long * along * Math.sin(lean), down: long * along * Math.cos(lean), turn };
  return { out: (long / bend) * (Math.cos(turn) - Math.cos(lean)), down: (long / bend) * (Math.sin(lean) - Math.sin(turn)), turn };
}

/** How far fingers bend to bring facing tips `gap` apart. */
export function bendFor(plan: FingerShape, gap: number): number {
  let [lo, hi] = [-0.2, CURL];
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (plan.root + onArc(plan, mid, 1).out > gap / 2) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** How far below its root a finger ends when facing tips are `gap` apart. */
export const tipDepth = (plan: FingerShape, gap: number): number => onArc(plan, bendFor(plan, gap), 1).down;

/** One rib with its share of the inner face, whose surface is at x = 0; the ribs' walls fold where the finger bends. */
function rib(s: number, pitch: number): THREE.BufferGeometry {
  const tall = 0.84 * pitch;
  return mergeGeometries([
    block(0.5 * s, tall, 0.74 * s, 0.42 * tall).translate(0.29 * s, 0, 0),
    block(0.36 * s, 1.35 * pitch, 0.58 * s, 0.05 * s).translate(0.2 * s, 0, 0),
    block(0.12 * s, 1.16 * pitch, 0.66 * s, 0.03 * s).translate(0.08 * s, 0, 0),
    block(0.06 * s, 0.4 * pitch, 0.6 * s, 0.025 * s).translate(0.03 * s, 0, 0),
  ]);
}

/** Four of them, facing in pairs along x and along z. `set` brings the tips of each pair that far apart. */
export function softFingers(material: THREE.Material, plan: FingerPlan, opts: PartOptions): { mesh: THREE.InstancedMesh; set(gap: number, across: number): void } {
  const { s, long, root, from } = plan, pitch = long / RIBS, mesh = new THREE.InstancedMesh(rib(s, pitch), material, 4 * RIBS);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  tag(mesh, opts, 'rubber');
  const quarter = [0, 1, 2, 3].map((i) => new THREE.Matrix4().makeRotationY((i * Math.PI) / 2));
  const at = new THREE.Vector3(), q = new THREE.Quaternion(), size = new THREE.Vector3(), m = new THREE.Matrix4(), Z = new THREE.Vector3(0, 0, 1);
  return {
    mesh,
    set(gap, across) {
      [gap, across].forEach((open, pair) => {
        const bend = bendFor(plan, open);
        for (let i = 0; i < RIBS; i++) {
          const p = onArc(plan, bend, (i + 0.5) / RIBS), k = 1 - ((1 - TAPER) * i) / (RIBS - 1);
          m.compose(at.set(root + p.out, from + p.down, 0), q.setFromAxisAngle(Z, -p.turn), size.set(k, 1, k));
          for (const facing of [0, 2]) mesh.setMatrixAt((pair + facing) * RIBS + i, m.clone().premultiply(quarter[pair + facing]));
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    },
  };
}
