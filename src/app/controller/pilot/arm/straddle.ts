/** Open jaws or fingers over a loose part: how wide they have to open for it, and where the tool has to be for them to go down round it. */
import * as THREE from 'three';
import type { GripControl } from '../../../../cad/parts/effectors/types';
import type { ToolGeometry } from '../../../../core/task/types';
import type { Prop, PropShelf } from '../../../../scene/stage/environment';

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

/** The directions the jaws, or both pairs of fingers, close along in the tool's own frame. */
export function jawAxes({ takes }: GripControl, tool: ToolGeometry): THREE.Vector3[] {
  const side = new THREE.Vector3(...tool.side).normalize();
  return takes === 'around' ? [side, side.clone().cross(new THREE.Vector3(...tool.approach).normalize())] : [side];
}

/** From where to where a part reaches along each of these directions in the world. */
function spans(o: THREE.Object3D, axes: THREE.Vector3[]): [number, number][] {
  const v = new THREE.Vector3(), out = axes.map((): [number, number] => [Infinity, -Infinity]);
  o.updateWorldMatrix(true, true);
  o.traverse((n) => {
    const { isMesh, geometry, matrixWorld } = n as THREE.Mesh;
    if (!isMesh) return;
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrixWorld);
      axes.forEach((a, k) => (out[k] = [Math.min(out[k][0], v.dot(a)), Math.max(out[k][1], v.dot(a))]));
    }
  });
  return out;
}

/** The loose part jaws on their way to `to` go down round. Pulled far past one, they still go round the one they are at. */
export function straddle(shelf: PropShelf, { grip, tool, frame, gap }: Jaws, to: THREE.Vector3, from: THREE.Vector3): Straddle | null {
  const reach = 0.3 * grip.max, part = shelf.near(to, reach) ?? shelf.near(from, reach);
  if (!part) return null;
  const axes = jawAxes(grip, tool).map((a) => a.transformDirection(frame.matrixWorld));
  const [[bottom, top], ...sides] = spans(part.object, [UP, ...axes]), deep = grip.deep ?? Infinity;
  return {
    part, top, lowest: Math.max(bottom, top - deep), enough: HELD * Math.min(top - bottom, deep),
    needs: Math.max(...sides.map(([lo, hi]) => hi - lo)),
    aside(at) {
      return axes.reduce((sum, a, i) => {
        const [lo, hi] = sides[i], room = Math.max((gap - (hi - lo)) / 2, 0), off = (lo + hi) / 2 - at.dot(a);
        return sum.addScaledVector(a, off - THREE.MathUtils.clamp(off, -room, room));
      }, new THREE.Vector3());
    },
  };
}

/** Whether the jaws of a tool at `at` have the part between them, with enough of it past their tips. */
export const holds = (s: Straddle, at: THREE.Vector3, gap: number): boolean =>
  s.needs <= gap + SLACK && s.aside(at).length() <= SLACK && s.top - at.z >= s.enough;
