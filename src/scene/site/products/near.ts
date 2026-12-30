/** Which strokes of paint each corner of a body gets its colour from, and how far along them. */
import * as THREE from 'three';
import type { Vec3 } from '../../../core/math/linear/vec';
import type { Product, Stroke } from '../../../core/site/products/product';

/** A corner that is so much nearer to one stroke than to the next gets all its paint from that (m). */
const EDGE = 0.1;

interface Line {
  points: readonly Vec3[];
  low: Vec3;
  high: Vec3;
}

const lines = new WeakMap<Product, readonly Line[]>();
const lined = (strokes: readonly Stroke[]) => strokes.map(({ way }): Line => {
  const points = way.map(({ p }) => p), ends = (pick: (...v: number[]) => number) => [0, 1, 2].map((k) => pick(...points.map((p) => p[k]))) as unknown as Vec3;
  return { points, low: ends(Math.min), high: ends(Math.max) };
});

const known = new WeakMap<THREE.BufferAttribute | THREE.InterleavedBufferAttribute, { near: THREE.BufferAttribute; first: THREE.BufferAttribute }>();

/** For each corner the nearest stroke and how far along it that is (m), the same of the second nearest; and `first` is the share it gets from the nearest. */
export function nearTo(product: Product, { attributes: { position } }: THREE.BufferGeometry): { near: THREE.BufferAttribute; first: THREE.BufferAttribute } {
  const was = known.get(position);
  if (was) return was;
  const all = lines.get(product) ?? lined(product.strokes()), { count } = position, near = new Float32Array(4 * count), first = new Float32Array(count);
  lines.set(product, all);
  for (let c = 0; c < count; c++) {
    const x = position.getX(c), y = position.getY(c), z = position.getZ(c);
    let least = Infinity, second = Infinity, at = 4 * c;
    for (let i = 0; i < all.length; i++) {
      const { points, low, high } = all[i], dx = Math.max(low[0] - x, x - high[0], 0), dy = Math.max(low[1] - y, y - high[1], 0), dz = Math.max(low[2] - z, z - high[2], 0);
      if (dx * dx + dy * dy + dz * dz >= second) continue;
      let far = Infinity, along = 0, been = 0;
      for (let k = 1; k < points.length; k++) {
        const a = points[k - 1], b = points[k], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], long = ux * ux + uy * uy + uz * uz, u = Math.min(1, Math.max(0, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / long));
        const d = (a[0] + u * ux - x) ** 2 + (a[1] + u * uy - y) ** 2 + (a[2] + u * uz - z) ** 2, whole = Math.sqrt(long);
        if (d < far) [far, along] = [d, been + u * whole];
        been += whole;
      }
      if (far < least) {
        [near[at + 2], near[at + 3], second] = [near[at], near[at + 1], least];
        [near[at], near[at + 1], least] = [i, along, far];
      } else if (far < second) [near[at + 2], near[at + 3], second] = [i, along, far];
    }
    first[c] = 0.5 + 0.5 * Math.min(1, (Math.sqrt(second) - Math.sqrt(least)) / EDGE);
  }
  const is = { near: new THREE.BufferAttribute(near, 4), first: new THREE.BufferAttribute(first, 1) };
  known.set(position, is);
  return is;
}
