/** The quick door of a loading dock: a curtain in two rails that runs up onto a roll, with a row of milky panes in it. */
import * as THREE from 'three';
import { DOOR } from '../../../../core/site/building/dock';
import { PAINT, paint } from '../../paints';
import { bar, block, merged, profile } from '../../shapes';
import { lamp } from '../parts/lamp';

const { wide, high, x: X, rail, roll } = DOOR;
/** Its curtain ends in the housing of the roll, so far over the way (m). */
const OVER = 0.14;
/** Of the curtain, the row of panes in it and its lower edge (m). */
const CLOTH = 0.008, PANES = { from: 1.2, to: 1.8, many: 4, post: 0.09 }, EDGE = 0.11;

export interface DoorLeaf {
  group: THREE.Group;
  lift(up: number): void;
}

/** The way it shuts, where it hangs, and its colour. */
export interface Way {
  wide: number;
  high: number;
  x: number;
  color?: string;
}

export function drawDoorLeaf({ wide, high, x: X, color = '#2f62a6' }: Way = DOOR): DoorLeaf {
  const group = new THREE.Group(), cloth = paint(color, 0.75), across = wide + 0.05, TOP = high + OVER, pane = (across - PANES.post) / PANES.many;
  const piece = (w: number, z0: number, z1: number, y = 0, of = cloth, thick = CLOTH) => block(group, [thick, w, z1 - z0], of, X, y, z0);
  piece(across, EDGE, PANES.from);
  piece(across, PANES.to, TOP);
  for (let i = 0; i <= PANES.many; i++) piece(PANES.post, PANES.from, PANES.to, (i - PANES.many / 2) * pane);
  piece(across - PANES.post, PANES.from, PANES.to, 0, paint('#b7c8d2', 0.18), CLOTH / 2);
  for (const z of [0.62, PANES.from, PANES.to, high - 0.25]) block(group, [0.024, across, 0.022], PAINT.alu(), X, 0, z - 0.011);
  // Yellow and black, so that nobody walks into it while it comes down.
  const stripes = 16, each = across / stripes;
  for (let i = 0; i < stripes; i++) block(group, [0.045, each, EDGE], i % 2 ? PAINT.rubber() : PAINT.yellow(), X, (i + 0.5) * each - across / 2);
  merged(group);
  const moved = (group.children as THREE.Mesh[]).map((m) => {
    m.updateMatrix();
    m.geometry.applyMatrix4(m.matrix);
    m.position.set(0, 0, 0);
    const at = m.geometry.attributes.position as THREE.BufferAttribute;
    return { at, from: Float32Array.from({ length: at.count }, (_, i) => at.getZ(i)) };
  });
  let was = 0;
  return {
    group,
    lift(up) {
      if (up === was) return;
      was = up;
      // What has come up to the roll is on it.
      for (const { at, from } of moved) {
        from.forEach((z, i) => at.setZ(i, Math.min(z + up, TOP)));
        at.needsUpdate = true;
      }
    },
  };
}

/** Its rails, the housing over the way, a box of buttons, and a red and a green lamp, which are given back. */
export function drawDoorFrame(g: THREE.Group): [red: THREE.Mesh, green: THREE.Mesh] {
  const side = wide / 2 + rail / 2 + 0.01, face = X - 0.065, half = wide / 2 + rail + 0.05, z = high + 0.02, dark = PAINT.trim();
  for (const s of [-1, 1]) {
    block(g, [0.13, rail, high + 0.02], PAINT.frame(), X, s * side);
    for (let i = 0; i < 8; i++) block(g, [0.134, rail + 0.004, 0.15], i % 2 ? PAINT.rubber() : PAINT.yellow(), X, s * side, 0.002 + i * 0.15);
    block(g, [0.4, 0.014, roll], dark, X - 0.12, s * half, z);
  }
  profile(g, [[X - 0.32, z + 0.1], [X - 0.24, z], [X + 0.08, z], [X + 0.08, z + roll], [X - 0.27, z + roll], [X - 0.32, z + roll - 0.06]], 2 * half - 0.014, PAINT.panel());
  bar(g, 0.075, dark, [X - 0.1, half, z + 0.2], [X - 0.1, half + 0.075, z + 0.2], 24);
  block(g, [0.05, 0.1, 0.2], PAINT.panel(), face - 0.025, -side, 1.35);
  [PAINT.green(), PAINT.red()].forEach((m, i) => bar(g, 0.018, m, [face - 0.05, -side, 1.49 - i * 0.075], [face - 0.064, -side, 1.49 - i * 0.075], 16));
  block(g, [0.05, 0.11, 0.24], dark, face - 0.025, side, 1.9);
  const lens = (color: 'red' | 'green', at: number): THREE.Mesh => {
    const lit = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 24).rotateZ(Math.PI / 2), lamp(color));
    bar(g, 0.041, PAINT.rubber(), [face - 0.05, side, at], [face - 0.056, side, at], 24);
    lit.position.set(face - 0.06, side, at);
    return lit;
  };
  return [lens('red', 2.075), lens('green', 1.965)];
}
