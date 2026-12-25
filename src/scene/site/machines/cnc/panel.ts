/** The control panel of a machine on its arm: a screen, keys, two knobs, a hand wheel, start and hold, and the red button that stops it all. */
import * as THREE from 'three';
import { PAINT, once, paint, picture } from '../../paints';
import { bar, block, drum } from '../../shapes';
import { outline, rounded, sheet, slab } from './plates';
import { type Shown, plot } from './plot';

export interface Console {
  /** Its front looks along x; the middle of the case (m), and how large it is. */
  x: number;
  y: number;
  z: number;
  deep: number;
  wide: number;
  high: number;
}

const knob = (g: THREE.Object3D, r: number, out: number, m: THREE.Material, x: number, y: number, z: number, sides = 20) => bar(g, r, m, [x, y, z], [x + out, y, z], sides);

/** `from` is where its arm leaves the housing. */
export function panel(g: THREE.Group, { x, y, z, deep, wide, high }: Console, from: readonly [number, number, number]): void {
  const w = wide / 2, h = high / 2, face = x + deep / 2, dark = PAINT.trim(), steel = PAINT.steel();
  sheet(g, 'y', outline([[x - deep / 2, z - h + 0.02], [face - 0.012, z - h], [face, z - h + 0.012], [face, z + h - 0.012], [face - 0.012, z + h], [x - deep / 2, z + h - 0.02]]), [y - w, y + w], PAINT.panel(), 0.006);
  sheet(g, 'x', rounded(new THREE.Shape(), [y - w + 0.014, y + w - 0.014], [z - h + 0.024, z + h - 0.024], 0.012), [face - 0.004, face + 0.004], dark, 0.002);
  // The arm: out of the housing, a joint, and down into the case.
  const top = z + h, up = from[2];
  slab(g, [from[0] - 0.004, from[0] + 0.012], [from[1] - 0.05, from[1] + 0.05], [up - 0.045, up + 0.045], dark, 0.004);
  bar(g, 0.024, PAINT.panel(), [from[0], from[1], up], [x, from[1], up], 20);
  drum(g, 0.032, 0.07, dark, x, from[1], up - 0.035);
  drum(g, 0.024, up - top - 0.02, PAINT.panel(), x, from[1], top);
  drum(g, 0.034, 0.016, dark, x, from[1], top - 0.004);

  const at = face + 0.004, low = z - h, left = y - w;
  for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) {
    const m = i > 6 ? paint(j ? '#8f979f' : '#e08a2a', 0.6) : i < 1 ? paint('#6f7880', 0.6) : paint('#c9ced3', 0.6);
    block(g, [0.004, 0.0185, 0.0165], m, at + 0.001, left + 0.045 + i * 0.0235 + (i > 6 ? 0.008 : 0), low + 0.13 + j * 0.0215);
  }
  const right = y + w - 0.075;
  const stop = z - 0.03, turned = z - 0.105;
  knob(g, 0.03, 0.006, PAINT.yellow(), at, right, stop, 32);
  knob(g, 0.012, 0.022, steel, at, right, stop, 14);
  knob(g, 0.02, 0.014, PAINT.red(), at + 0.02, right, stop, 28);
  for (const [k, dy] of [[0, -0.024], [1, 0.024]]) {
    knob(g, 0.016, 0.004, steel, at, right + dy, turned);
    knob(g, 0.0125, 0.018, PAINT.rubber(), at, right + dy, turned);
    slab(g, [at + 0.018, at + 0.0195], [right + dy - 0.001, right + dy + 0.001], [turned, turned + 0.011], PAINT.panel(), 0);
    knob(g, 0.014, 0.004, steel, at, right + dy, low + 0.062);
    knob(g, 0.011, 0.01, k ? PAINT.red() : PAINT.green(), at, right + dy, low + 0.062);
  }
  knob(g, 0.036, 0.008, steel, at, left + 0.09, low + 0.068, 32);
  knob(g, 0.031, 0.02, PAINT.rubber(), at, left + 0.09, low + 0.068, 32);
  knob(g, 0.005, 0.018, PAINT.alu(), at + 0.02, left + 0.09, low + 0.09, 12);
}

/** What the screen shows: the program's ways over the part, and bars beside them. */
const face = (shown: Shown) => picture(`cnc screen ${shown.id}`, 512, 300, (c) => {
  c.fillStyle = '#10202b';
  c.fillRect(0, 0, 512, 300);
  c.fillStyle = '#1d3645';
  c.fillRect(0, 0, 512, 26);
  c.fillRect(326, 40, 172, 200);
  for (let i = 0; i < 5; i++) c.fillRect(14 + i * 98, 254, 90, 34);
  c.fillStyle = '#58c6a4';
  c.fillRect(14, 254, 90, 34);
  plot(c, shown);
  for (let i = 0; i < 7; i++) {
    c.fillStyle = '#8fa9b8';
    c.fillRect(338, 54 + i * 26, 22, 9);
    c.fillStyle = i < 3 ? '#d9e6ee' : '#58c6a4';
    c.fillRect(372, 54 + i * 26, [96, 74, 110, 64, 88, 40, 104][i], 9);
  }
});

export function screen({ x, y, z, deep, wide, high }: Console, shown: Shown): THREE.Mesh {
  const map = face(shown), m = once(`cnc screen ${shown.id}`, () => new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.75, roughness: 0.25 }));
  const o = new THREE.Mesh(new THREE.PlaneGeometry(wide - 0.07, (wide - 0.07) * (300 / 512)).rotateY(Math.PI / 2).rotateX(Math.PI / 2), m);
  o.position.set(x + deep / 2 + 0.0052, y, z + high / 2 - 0.05 - ((wide - 0.07) * 150) / 512);
  return o;
}
