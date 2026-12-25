/** Open jaws or fingers over a loose part: how wide they have to open for it, and where the tool has to be for them to go down round it. */
import * as THREE from 'three';
import type { GripControl } from '../../../../../cad/parts/effectors/types';
import type { ToolGeometry } from '../../../../../core/task/types';
import type { Prop, PropShelf } from '../../../../../scene/stage/environment';

/** The jaws as they are: `frame` is the object that rides with the tool, `gap` how far they are open. */
export interface Jaws {
  grip: GripControl;
  tool: ToolGeometry;
  frame: THREE.Object3D;
  gap: number;
}

export interface Straddle {
  part: Prop;
  top: number;
  /** How low the tips can go: to its foot, or until its top meets the tool's body. */
  lowest: number;
  /** How much of it has to be past the tips for them to hold it (m). */
  enough: number;
  /** The least opening that goes round it as it stands (m). */
  needs: number;
  /** What a tool at this point has to move by for its jaws to clear it. */
  aside(at: THREE.Vector3): THREE.Vector3;
}

const UP = new THREE.Vector3(0, 0, 1);
/** How far off its place the tool may be and still take the part (m), and how much of the part's height, or of the jaws', has to be between them. */
const SLACK = 0.004;
const HELD = 0.25;

/** The directions the jaws, or both pairs of fingers, close along in the tool's own frame; for three fingers, the way out to each. */
export function jawAxes({ takes }: GripControl, tool: ToolGeometry): THREE.Vector3[] {
  const side = new THREE.Vector3(...tool.side).normalize(), down = new THREE.Vector3(...tool.approach).normalize();
  if (takes === 'three') return [0, 1, 2].map((k) => side.clone().applyAxisAngle(down, (k * 2 * Math.PI) / 3));
  return takes === 'around' ? [side, side.clone().cross(down)] : [side];
}

/** How far a part reaches along `axis`, both in its own frame, or in the world with `placed`. */
export function reaching(o: THREE.Object3D, axis: THREE.Vector3, placed = false): number {
  const v = new THREE.Vector3(), toOwn = new THREE.Matrix4();
  o.updateWorldMatrix(true, true);
  if (!placed) toOwn.copy(o.matrixWorld).invert();
  let far = -Infinity;
  o.traverse((n) => {
    const { isMesh, geometry, matrixWorld } = n as THREE.Mesh;
    if (!isMesh) return;
    const m = toOwn.clone().multiply(matrixWorld), { position } = geometry.attributes;
    for (let i = 0; i < position.count; i++) far = Math.max(far, v.fromBufferAttribute(position, i).applyMatrix4(m).dot(axis));
  });
  return far;
}

/** The loose part jaws on their way to `to` go down round. Pulled far past one, they still go round the one they are at. */
export function straddle(shelf: PropShelf, { grip, tool, frame, gap }: Jaws, to: THREE.Vector3, from: THREE.Vector3): Straddle | null {
  const near = 0.3 * grip.max, part = shelf.near(to, near) ?? shelf.near(from, near);
  if (!part) return null;
  const axes = jawAxes(grip, tool).map((a) => a.transformDirection(frame.matrixWorld)), three = grip.takes === 'three';
  const reach = (a: THREE.Vector3) => reaching(part.object, a, true), back = (a: THREE.Vector3) => -reach(a.clone().negate());
  const top = reach(UP), bottom = back(UP), deep = grip.deep ?? Infinity;
  const sides = axes.map((a): [number, number] => [three ? 0 : back(a), reach(a)]);
  const needs = three ? (2 / 3) * sides.reduce((sum, [, hi]) => sum + hi, 0) : Math.max(...sides.map(([lo, hi]) => hi - lo));
  // Beside a jaw that does not move, the middle of the opening is not where the tool points.
  const middle = grip.still === undefined ? 0 : grip.still + gap / 2;
  return {
    part, top, needs, lowest: Math.max(bottom, top - deep), enough: HELD * Math.min(top - bottom, deep),
    aside(at) {
      if (three) {
        const off = axes.reduce((sum, a, i) => sum.addScaledVector(a, (2 / 3) * (sides[i][1] - at.dot(a))), new THREE.Vector3());
        return off.setLength(Math.max(off.length() - Math.max((gap - needs) / 2, 0), 0));
      }
      return axes.reduce((sum, a, i) => {
        const [lo, hi] = sides[i], room = Math.max((gap - (hi - lo)) / 2, 0), off = (lo + hi) / 2 - at.dot(a) - middle;
        return sum.addScaledVector(a, off - THREE.MathUtils.clamp(off, -room, room));
      }, new THREE.Vector3());
    },
  };
}

/** Whether the jaws of a tool at `at` have the part between them, with enough of it past their tips. */
export const holds = (s: Straddle, at: THREE.Vector3, gap: number): boolean =>
  s.needs <= gap + SLACK && s.aside(at).length() <= SLACK && s.top - at.z >= s.enough;
