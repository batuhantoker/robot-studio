/** The lamps on a post that tell from afar how a machine is doing: green while it works, amber when it waits for someone, red when it was stopped. */
import * as THREE from 'three';
import { PAINT, once } from '../../paints';
import { drum } from '../../shapes';

const LAMPS = ['#2fbf6b', '#f5a623', '#e2362f'] as const;
const HIGH = 0.055, R = 0.03;

const lens = (color: string, on: boolean) => once(`lens ${color} ${on}`, () =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.25, emissive: on ? color : '#000000', emissiveIntensity: on ? 1.7 : 0 }));

export interface StackLight {
  lamps: THREE.Mesh[];
  /** Light one of them, from the top: green, amber, red. */
  show(which: number): void;
}

/** What doesn't change: foot, post, the rings between the lamps and the cap; (x, y, z) is where it stands. */
export function post(g: THREE.Group, x: number, y: number, z: number, high = 0.16): void {
  drum(g, 0.034, 0.012, PAINT.trim(), x, y, z);
  drum(g, 0.0125, high, PAINT.alu(), x, y, z);
  for (let i = 0; i <= LAMPS.length; i++) drum(g, R + 0.002, 0.008, PAINT.rubber(), x, y, z + high + i * (HIGH + 0.008));
  drum(g, R, 0.012, PAINT.rubber(), x, y, z + high + LAMPS.length * (HIGH + 0.008) + 0.008, 0.012);
}

export function stackLight(x: number, y: number, z: number, high = 0.16): StackLight {
  const geometry = new THREE.CylinderGeometry(R, R, HIGH, 24).rotateX(Math.PI / 2);
  const lamps = LAMPS.map((color, i) => {
    const o = new THREE.Mesh(geometry, lens(color, false));
    o.position.set(x, y, z + high + 0.008 + (LAMPS.length - 1 - i) * (HIGH + 0.008) + HIGH / 2);
    return o;
  });
  return { lamps, show: (which) => lamps.forEach((o, i) => (o.material = lens(LAMPS[i], i === which))) };
}
