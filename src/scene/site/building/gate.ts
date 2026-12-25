/** Draws a sectional door: its leaf, the rails it runs in, springs and motor over it, and the buttons and lamp beside it. */
import * as THREE from 'three';
import { type GateMemory, type GateSet, LEAF, RAIL, TURN, under } from '../../../core/site/building/gate';
import { THICK } from '../../../core/site/building/parts/shell';
import { gone } from '../../../core/site/building/parts/sight';
import type { Draw, Drawing } from '../drawing';
import { PAINT, once } from '../paints';
import { bar, block, drum, merged, moving } from '../shapes';
import { drawLeaf, railAt } from './gate/leaf';
import { SKIN, steelSkin } from './hall/made-of/skins';
import { footPlate } from './hall/made-of/steel';

const light = (color: string): THREE.MeshStandardMaterial =>
  once(`gate lamp ${color}`, () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.4 }));

/** Rails with their bend, the bar that holds them apart at the back, and the guards round their feet. */
function rails(g: THREE.Group, { width, height, stands }: GateSet): void {
  const steel = PAINT.steel(), top = height + TURN, far = under(height), side = width / 2 + RAIL / 2 + 0.01;
  for (const s of [-1, 1]) {
    const y = s * side;
    block(g, [0.05, 0.045, height + 0.04], steel, LEAF.x, y);
    block(g, [0.008, 0.09, top], steel, -0.005, y + s * 0.02);
    for (let i = 0; i < 7; i++) {
      const [a, b] = [i, i + 1].map((k) => railAt(height, height + 0.04 + ((top - height - 0.04) * (Math.PI / 2) * k) / 7));
      bar(g, 0.024, steel, [a[0], y, a[1]], [b[0], y, b[1]], 8);
    }
    const [from] = railAt(height, 2 * height);
    block(g, [far + LEAF.x - 0.32, 0.045, 0.05], steel, -(far - LEAF.x + 0.32) / 2, y, top - 0.025);
    block(g, [0.125, 0.012, 1.1], PAINT.yellow(), -0.0625, y + s * 0.055, 0.004);
    block(g, [0.012, 0.115, 1.1], PAINT.yellow(), -0.119, y + s * 0.003, 0.004);
    if (stands === 'free') {
      block(g, [0.07, 0.07, top - 0.03], PAINT.frame(), 0.08 - far, y);
      footPlate(g, PAINT.frame(), 0.2, 0.2, 0.08 - far, y);
      footPlate(g, PAINT.frame(), 0.3, 0.2, 0.02, y + s * 0.05);
      block(g, [0.012, 0.115, 1.1], PAINT.yellow(), 0.106, y, 0.02);
    } else bar(g, 0.011, steel, [from * 0.72, y, top], [-0.01, y, top + 0.5], 8);
  }
  block(g, [0.05, width + 0.2, 0.06], steel, 0.06 - far, 0, top - 0.03);
}

/** The shaft with its springs and cable drums, and the motor at one end. */
function drive(g: THREE.Group, { width, height }: GateSet): void {
  const steel = PAINT.steel(), z = height + TURN + 0.15, x = -0.12, end = width / 2 + 0.08, spring = Math.min(1, width * 0.3);
  bar(g, 0.014, steel, [x, -end - 0.05, z], [x, end, z], 12);
  for (const s of [-1, 1]) {
    bar(g, 0.065, PAINT.alu(), [x, s * (end - 0.05), z], [x, s * (end - 0.12), z], 24);
    for (let i = 0; i < 9; i++) bar(g, i % 2 ? 0.036 : 0.042, PAINT.trim(), [x, s * (0.06 + (spring * i) / 9), z], [x, s * (0.06 + (spring * (i + 1)) / 9), z], 16);
    block(g, [0.16, 0.01, 0.2], steel, x + 0.04, s * end, z - 0.1);
  }
  block(g, [0.16, 0.05, 0.16], steel, x + 0.04, 0, z - 0.08);
  block(g, [0.15, 0.12, 0.2], PAINT.trim(), x - 0.01, -end - 0.07, z - 0.1);
  drum(g, 0.058, 0.2, PAINT.blue(), x - 0.01, -end - 0.07, z - 0.3);
}

/** Push buttons on one side, and a red and a green lamp on the other; gives back the two lights. */
function beside(g: THREE.Group, { width, height, stands }: GateSet): [red: THREE.Mesh, green: THREE.Mesh] {
  const y = width / 2 + (stands === 'free' ? 0.06 : 0.24), x = stands === 'free' ? 0.1 : 0, face = stands === 'free' ? 1 : -1;
  block(g, [0.06, 0.13, 0.26], PAINT.panel(), x + face * 0.03, -y, 1.32);
  [PAINT.plastic(), PAINT.red(), PAINT.plastic()].forEach((m, i) => bar(g, 0.018, m, [x + face * 0.055, -y, 1.38 + i * 0.07], [x + face * 0.072, -y, 1.38 + i * 0.07], 16));
  block(g, [0.014, 0.022, height + TURN - 1.6], PAINT.panel(), x + face * 0.007, -y, 1.58);
  block(g, [0.05, 0.11, 0.22], PAINT.trim(), x + face * 0.025, y, 1.85);
  return (['#e5232f', '#2fbf6b'] as const).map((color, i) => {
    const z = 2.01 - i * 0.1, lens: [THREE.Vector3Tuple, THREE.Vector3Tuple] = [[x + face * 0.05, y, z], [x + face * 0.058, y, z]];
    bar(g, 0.034, PAINT.rubber(), ...lens, 20);
    const lit = moving(bar(g, 0.031, light(color), lens[0], [x + face * 0.06, y, z], 20));
    lit.castShadow = false;
    return lit;
  }) as [THREE.Mesh, THREE.Mesh];
}

export const drawGate: Draw<GateSet, GateMemory> = ({ set }): Drawing<GateMemory> => {
  const { width, height, opens, stands } = set, free = stands === 'free', top = height + TURN, frame = free ? PAINT.frame() : steelSkin('door');
  const all = new THREE.Group(), leaf = drawLeaf(set), group = new THREE.Group().add(leaf.group), seeThrough = new THREE.Group().add(leaf.seeThrough);
  rails(all, set);
  drive(all, set);
  const [red, green] = beside(all, set);
  for (const s of [-1, 1]) block(all, free ? [0.1, 0.1, top + 0.24] : [0.05, 0.07, height + 0.07], frame, free ? 0.05 : 0.01, s * (width / 2 + (free ? 0.06 : 0.035)));
  block(all, free ? [0.1, width + 0.02, 0.1] : [0.05, width, 0.07], frame, free ? 0.05 : 0.01, 0, height);
  if (free) {
    block(all, [0.1, width + 0.02, 0.1], frame, 0.05, 0, top + 0.14);
    block(all, [0.03, width + 0.02, TURN + 0.04], SKIN.door(), 0.05, 0, height + 0.1);
  }
  // In a wall its steel is seen like the hall's, and it casts no shadow like the hall's walls: that alone would lie outside behind the wall.
  const steel = free ? group : seeThrough;
  steel.add(merged(all));
  block(steel, [free ? 0.1 : THICK, width, 0.005], steelSkin('door'), free ? 0.05 : THICK / 2);
  if (!free) for (const g of [group, seeThrough]) g.traverse((o) => void (o.castShadow = false));
  const pose = ({ up }: Pick<GateMemory, 'up'>) => {
    leaf.lift(up);
    [red.visible, green.visible] = [up < height, up >= height];
  };
  pose({ up: opens === 'open' ? height : 0 });
  let cut = false;
  return {
    group, seeThrough, pose,
    seen({ x }) {
      if (free) return;
      cut = gone(x, cut);
      // Its sill stays, as the feet of the walls do.
      for (const o of [all, leaf.group, leaf.seeThrough]) o.visible = !cut;
    },
  };
};
