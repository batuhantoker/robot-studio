/** Draws parts that are written down as boxes and drums: with their edges broken, so that light catches on them, in the paint of the whole or their own. */
import * as THREE from 'three';
import type { Vec3 } from '../../../core/math/linear/vec';
import type { Body } from '../../../core/site/products/made/body';
import { isCoated } from '../../../core/site/products/made/order';
import type { Product } from '../../../core/site/products/product';
import { paint } from '../paints';
import type { DrawPart } from './draw';
import { glazing, skinOf } from './looks';

/** How far edges are broken at the most, and as a share of how thin a thing is (m). */
const EDGE = { most: 0.004, share: 0.25 };
const LOOKS = { painted: ['#dfe3e5', 0.38, 0.05], plastic: ['#2b2f34', 0.55, 0], metal: ['#b4b9be', 0.34, 0.75], rubber: ['#23262a', 0.9, 0] } as const;

function skin({ color, look }: Body, done: readonly string[], isLate: boolean): THREE.Material {
  if (look === 'glass') return glazing();
  if (!color && !look && !isLate) return skinOf(done);
  const [own, rough, metal] = LOOKS[look ?? 'painted'];
  return paint(color ?? own, rough, metal);
}

/** A box whose edges and corners are cut off: 6 sides, 12 edges and 8 corners, each flat. */
function cutBox([l, w, h]: Vec3, e: number): THREE.BufferGeometry {
  const half = [l / 2, w / 2, h / 2], at: number[] = [], out: number[] = [], index: number[] = [];
  const face = (corners: readonly number[][], n: readonly number[]) => {
    const first = at.length / 3, long = Math.hypot(...n), [a, b, c] = corners, u = [0, 1, 2].map((k) => b[k] - a[k]), v = [0, 1, 2].map((k) => c[k] - a[k]);
    const turn = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    for (const p of corners) (at.push(...p), out.push(...n.map((x) => x / long)));
    for (let i = 2; i < corners.length; i++) index.push(first, ...(turn > 0 ? [first + i - 1, first + i] : [first + i, first + i - 1]));
  };
  /** The corner of the side square to `k` that is towards these signs. */
  const corner = (s: readonly number[], k: number) => s.map((v, i) => v * (half[i] - (i === k ? 0 : e)));
  for (let k = 0; k < 3; k++) for (const s of [1, -1]) {
    const [i, j] = [(k + 1) % 3, (k + 2) % 3], to = (a: number, b: number) => { const v = [0, 0, 0]; [v[k], v[i], v[j]] = [s, a, b]; return v; };
    face([to(1, 1), to(-1, 1), to(-1, -1), to(1, -1)].map((v) => corner(v, k)), to(0, 0));
    if (!e) continue;
    // The edge between this side and the next one, along the third.
    for (const r of [1, -1]) {
      const by = (c: number) => { const v = [0, 0, 0]; [v[k], v[i], v[j]] = [s, r, c]; return v; };
      face([corner(by(1), k), corner(by(-1), k), corner(by(-1), i), corner(by(1), i)], by(0));
    }
  }
  if (e) for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) face([0, 1, 2].map((k) => corner([x, y, z], k)), [x, y, z]);
  return new THREE.BufferGeometry().setIndex(index).setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(out, 3));
}

/** A drum with its two rims broken; it stands along z. */
function cutDrum(r: number, long: number, e: number): THREE.BufferGeometry {
  const line = [[0, -long / 2], [r - e, -long / 2], [r, e - long / 2], [r, long / 2 - e], [r - e, long / 2], [0, long / 2]], sides = r > 0.1 ? 48 : r > 0.03 ? 28 : 16;
  const at: number[] = [], out: number[] = [], index: number[] = [];
  for (let i = 1; i < line.length; i++) {
    const [[a, y], [b, z]] = [line[i - 1], line[i]], far = Math.hypot(b - a, z - y) || 1, first = at.length / 3;
    for (let k = 0; k <= sides; k++) {
      const [c, s] = [Math.cos((2 * Math.PI * k) / sides), Math.sin((2 * Math.PI * k) / sides)], n = [(c * (z - y)) / far, (s * (z - y)) / far, (a - b) / far];
      at.push(a * c, a * s, y, b * c, b * s, z);
      out.push(...n, ...n);
      if (!k) continue;
      const j = first + 2 * k;
      // Next to the axis there is only one.
      index.push(...(a ? [j - 2, j, j - 1] : []), ...(b ? [j, j + 1, j - 1] : []));
    }
  }
  return new THREE.BufferGeometry().setIndex(index).setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(out, 3));
}

function shapeOf({ lo, hi, round }: Body): THREE.BufferGeometry {
  const size = [0, 1, 2].map((k) => hi[k] - lo[k]) as Vec3, e = Math.min(EDGE.most, EDGE.share * Math.min(...size));
  if (round === undefined) return cutBox(size, e);
  const g = cutDrum(size[(round + 1) % 3] / 2, size[round], e);
  return round === 2 ? g : round ? g.rotateX(Math.PI / 2) : g.rotateY(Math.PI / 2);
}

export const drawBodies = (product: Product): DrawPart => (part, done) => product.bodies!(part).map((body) => {
  const o = new THREE.Mesh(shapeOf(body), skin(body, done, !isCoated(part, product.steps)));
  o.position.set(...([0, 1, 2].map((k) => (body.lo[k] + body.hi[k]) / 2) as Vec3));
  o.castShadow = o.receiveShadow = true;
  return o;
});
