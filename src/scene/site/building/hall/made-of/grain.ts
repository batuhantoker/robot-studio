/** Soft patches and speckles that repeat without a seam: what concrete, plaster and worn paint are made of. */
import * as THREE from 'three';
import { rng } from '../../../../../core/math/random/rng';

/** Smooth noise from 0 to 1 on `size` x `size` points; each layer has so many patches across, and its share of the whole. */
export function patches(size: number, seed: number, layers: readonly (readonly [across: number, share: number])[]): Float32Array {
  const all = new Float32Array(size * size), next = rng(seed), ease = (t: number) => t * t * (3 - 2 * t);
  for (const [n, share] of layers) {
    const at = Float32Array.from({ length: n * n }, next);
    for (let y = 0; y < size; y++) {
      const gy = (y * n) / size, y0 = Math.floor(gy), v = ease(gy - y0), up = y0 * n, down = ((y0 + 1) % n) * n;
      for (let x = 0; x < size; x++) {
        const gx = (x * n) / size, x0 = Math.floor(gx), u = ease(gx - x0), x1 = (x0 + 1) % n;
        all[y * size + x] += share * ((at[up + x0] * (1 - u) + at[up + x1] * u) * (1 - v) + (at[down + x0] * (1 - u) + at[down + x1] * u) * v);
      }
    }
  }
  return all;
}

const kept = new Map<string, THREE.DataTexture>();

/** A picture worked out point by point, `metres` wide where a face is measured in metres, and used by all who ask for it by this key. */
export function worked(key: string, size: number, metres: number, color: boolean, make: () => (i: number) => readonly [number, number, number]): THREE.DataTexture {
  const had = kept.get(key);
  if (had) return had;
  const data = new Uint8Array(size * size * 4), at = make();
  for (let i = 0; i < size * size; i++) data.set([...at(i).map((v) => Math.round(255 * Math.min(Math.max(v, 0), 1))), 255], i * 4);
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  [t.magFilter, t.minFilter, t.generateMipmaps, t.anisotropy] = [THREE.LinearFilter, THREE.LinearMipmapLinearFilter, true, 8];
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.setScalar(1 / metres);
  t.needsUpdate = true;
  kept.set(key, t);
  return t;
}

/** Smoothed concrete: soft clouds, and speckles of the stone in it. */
export const concrete = () => worked('concrete', 512, 4, true, () => {
  const soft = patches(512, 7, [[4, 0.3], [9, 0.3], [23, 0.24], [64, 0.16]]), next = rng(3);
  return (i) => {
    const v = 0.64 + 0.075 * (soft[i] - 0.5) + 0.03 * (next() - 0.5);
    return [v * 1.004, v, v * 0.988];
  };
});
