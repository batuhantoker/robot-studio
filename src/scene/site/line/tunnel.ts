/** Draws what a unit goes through by itself: the primer and the oven as boxes with what they need on their roofs, and the arches of light. */
import * as THREE from 'three';
import { lengthOf } from '../../../core/site/line/places/size';
import { type Arches, type TunnelMemory, type TunnelSet, archesOf } from '../../../core/site/line/places/tunnel';
import type { Draw } from '../drawing';
import { PAINT, once, paint } from '../paints';
import { bar, block, drum, many, merged } from '../shapes';
import { bed } from './bed';
import { type Box, boxOf, panesOf, shell } from './shell';

const NAMES = { primer: 'Primer', oven: 'Oven', light: 'Light check' } as const, COLORS = { primer: '#2c7a7b', oven: '#b5482a', light: '#2f62a6' } as const;

const hot = () => once('oven glow', () => new THREE.MeshStandardMaterial({ color: '#ff8a3c', emissive: '#ff6a1c', emissiveIntensity: 1.6, roughness: 0.5 }));
const white = () => once('tunnel light', () => new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#f4f8ff', emissiveIntensity: 1.1, roughness: 0.4 }));

/** On the roof of the oven: a burner with its pipe for gas, and two chimneys. */
function burner(g: THREE.Group): void {
  block(g, [1.3, 0.9, 0.55], PAINT.alu(), 0.2, -0.45);
  block(g, [0.34, 0.34, 0.34], PAINT.red(), 1.02, -0.45, 0.08);
  bar(g, 0.035, PAINT.yellow(), [1.02, -0.45, 0.25], [1.02, -1.3, 0.25]);
  bar(g, 0.035, PAINT.yellow(), [1.02, -1.3, 0.25], [2.4, -1.3, 0.25]);
  for (const x of [-1.7, 1.8]) {
    drum(g, 0.17, 0.95, PAINT.steel(), x, 0.7);
    drum(g, 0.19, 0.03, PAINT.trim(), x, 0.7);
    drum(g, 0.27, 0.1, PAINT.steel(), x, 0.7, 1.02, 0.04);
  }
}

/** On the roof of the primer: a tank, a pump, and the pipe that goes down on one side. */
function tank(g: THREE.Group): void {
  bar(g, 0.38, PAINT.alu(), [-1.7, 0.6, 0.5], [0.3, 0.6, 0.5], 32);
  for (const x of [-1.35, -0.05]) block(g, [0.1, 0.62, 0.3], PAINT.frame(), x, 0.6);
  block(g, [0.4, 0.3, 0.24], PAINT.frame(), 1.1, 0.6);
  bar(g, 0.12, PAINT.blue(), [0.95, 0.6, 0.36], [1.4, 0.6, 0.36], 24);
  const pipe = paint('#2c7a7b', 0.45, 0.2), run = [[0.3, 0.6, 0.36], [0.95, 0.6, 0.36], [1.4, 0.6, 0.36], [1.9, 0.6, 0.36], [1.9, -1.2, 0.36], [1.9, -1.2, 0]] as const;
  run.slice(1).forEach((to, i) => bar(g, 0.045, pipe, run[i], to));
  for (const y of [-0.9, -0.3]) drum(g, 0.22, 0.12, PAINT.trim(), -1.2, y, 0, 0.2);
}

/** What is on its roof, made for one as long and as wide as this and smaller on a smaller one (m). */
const TOP = { long: 5.2, wide: 3.2 };

function onRoof(g: THREE.Group, { long, wide, high }: Box, type: 'primer' | 'oven'): void {
  const top = new THREE.Group();
  (type === 'oven' ? burner : tank)(top);
  top.scale.setScalar(Math.min(1, long / TOP.long, wide / TOP.wide));
  top.position.z = high;
  g.add(top);
}

/** What shines in there, seen through the panes and when a door is open. */
function inside(g: THREE.Group, box: Box, type: 'primer' | 'oven'): void {
  const { long, wide, high, way } = box, { from, to } = panesOf(box), y = wide / 2 - 0.12, n = Math.max(2, Math.round(long / 0.87));
  for (const s of [1, -1]) {
    // Not before the panes.
    if (type === 'oven') for (const z of [from - 0.5, from - 0.1, to + 0.15, to + 0.5]) block(g, [long - 0.7, 0.03, 0.05], hot(), 0, s * y, z);
    else for (let i = 0; i < n; i++) bar(g, 0.02, PAINT.steel(), [(i - (n - 1) / 2) * 0.8, s * y, 0.4], [(i - (n - 1) / 2) * 0.8, s * y, high - 0.7], 8);
    block(g, [long - 0.6, 0.12, 0.04], type === 'oven' ? hot() : white(), 0, (s * (way.wide - 0.5)) / 2, high - 0.22);
  }
}

function arches(group: THREE.Group, { at: xs, wide, high, thick }: Arches): (m: TunnelMemory, time: number) => void {
  const n = xs.length, still = new THREE.Group(), y = (wide - thick) / 2;
  for (const x of xs) {
    for (const s of [1, -1]) {
      block(still, [thick, thick, high - thick], PAINT.frame(), x, s * y);
      block(still, [0.24, 0.22, 0.012], PAINT.plastic(), x, s * y);
    }
    block(still, [thick, wide, thick], PAINT.frame(), x, 0, high - thick);
  }
  for (const s of [1, -1]) block(still, [xs[n - 1] - xs[0], 0.06, 0.1], PAINT.frame(), 0, s * (y + 0.02), high - 0.11);
  // Three lights to each arch: one on either side, and one over the unit.
  const lit = new THREE.MeshBasicMaterial({ color: '#ffffff' }), in_ = y - thick / 2 - 0.012, tall = high - thick - 0.35, lights = many(group, 3 * n, new THREE.BoxGeometry(1, 1, 1), lit, () => [0, 0, 0]), at = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < 3 * n; i++) {
    const x = xs[Math.floor(i / 3)], k = (i % 3) - 1;
    lights.setMatrixAt(i, k ? at.makeScale(0.07, 0.02, tall).setPosition(x, k * in_, 0.25 + tall / 2) : at.makeScale(0.07, 2 * in_ - 0.1, 0.02).setPosition(x, 0, high - thick - 0.012));
    lights.setColorAt(i, c.set('#dfe9f5'));
  }
  lights.castShadow = lights.receiveShadow = false;
  lights.computeBoundingSphere();
  group.add(still);
  let was = '';
  return ({ stands }, time) => {
    // While a unit is looked at, a bright line goes over it from arch to arch.
    const on = stands ? Math.floor(time * 5) % n : -1, key = `${stands} ${on}`;
    if (key === was) return;
    was = key;
    for (let i = 0; i < 3 * n; i++) lights.setColorAt(i, c.setScalar(Math.floor(i / 3) === on ? 1.6 : stands ? 0.95 : 0.6));
    lights.instanceColor!.needsUpdate = true;
  };
}

export const drawTunnel: Draw<TunnelSet, TunnelMemory> = ({ set }) => {
  const group = new THREE.Group(), seeThrough = new THREE.Group(), ran = bed(group, lengthOf(set)), { type } = set;
  if (type === 'light') {
    const shines = arches(group, archesOf(set));
    return { group: merged(group), pose: (m, time) => { ran(m.ran); shines(m, time); } };
  }
  const box = boxOf(set), doors = shell(group, seeThrough, box, { words: NAMES[type], color: COLORS[type], ends: [-1, 1], panes: true });
  inside(group, box, type);
  onRoof(group, box, type);
  return {
    group: merged(group), seeThrough,
    pose(m) {
      ran(m.ran);
      doors.get(-1)!(Math.min(m.in, box.way.high));
      doors.get(1)!(Math.min(m.out, box.way.high));
    },
  };
};
