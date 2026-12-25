/** Paint on the floor, a little worn: flat shapes with their corners in metres. */
import * as THREE from 'three';
import { once } from '../../paints';
import { patches, worked } from '../hall/made-of/grain';
import { onFloor } from './floor-layers';

export type Corner = readonly [x: number, y: number];

/** By the names the kinds have for them, duller than paint on steel. */
const COLORS: Record<string, string> = { yellow: '#cf9a22', white: '#c6c9c7', blue: '#34598c', red: '#a0323a', green: '#3a7a5b' };

/** Where feet and wheels went it is thinner, and here and there a fleck is gone. */
const wear = () => worked('worn paint', 512, 3, false, () => {
  const soft = patches(512, 21, [[3, 0.35], [7, 0.3], [19, 0.35]]), fine = patches(512, 22, [[48, 0.4], [128, 0.6]]);
  return (i) => {
    const thin = Math.max(0, soft[i] - 0.5) * 1.1, fleck = Math.max(0, fine[i] - 0.74 + 0.5 * thin) * 3, v = 0.94 - thin - fleck;
    return [v, v, v];
  };
});

/** Convex shapes, their corners against the clock, in one mesh. */
export function painted(shapes: readonly (readonly Corner[])[], color: string, layer: number): THREE.Mesh {
  const at: number[] = [], uv: number[] = [], up: number[] = [];
  for (const shape of shapes) for (let i = 2; i < shape.length; i++) for (const [x, y] of [shape[0], shape[i - 1], shape[i]]) {
    at.push(x, y, 0);
    uv.push(x, y);
    up.push(0, 0, 1);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, values, size] of [['position', at, 3], ['normal', up, 3], ['uv', uv, 2]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  const mesh = new THREE.Mesh(g, once(`floor paint ${color}`, () => onFloor(new THREE.MeshStandardMaterial({ color: COLORS[color], alphaMap: wear(), roughness: 0.8 }))));
  // By colour, so that two marks that cross don't change places while the camera moves.
  mesh.renderOrder = layer + 0.01 * Object.keys(COLORS).indexOf(color);
  return mesh;
}

/** What of a convex shape lies where a·x + b·y is at least c. */
export function clipped(shape: readonly Corner[], a: number, b: number, c: number): Corner[] {
  return shape.flatMap((p, i): Corner[] => {
    const q = shape[(i + 1) % shape.length], [dp, dq] = [p, q].map(([x, y]) => a * x + b * y - c), t = dp / (dp - dq);
    const kept: Corner[] = dp >= 0 ? [p] : [];
    return dp * dq < 0 ? [...kept, [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]] : kept;
  });
}
