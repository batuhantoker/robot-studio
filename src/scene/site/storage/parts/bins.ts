/** Bins for small parts: open at the front, with a label on the lip and a heap of something in them. */
import * as THREE from 'three';
import { rng, uniform } from '../../../../core/math/random/rng';
import { Pieces, many, patch } from '../../goods/pieces';

interface Bin {
  long: number;
  wide: number;
  high: number;
}

/** So many of the small ones fit a bay, or of the large ones (m). */
const SMALL: Bin = { long: 0.4, wide: 0.152, high: 0.14 }, LARGE: Bin = { long: 0.4, wide: 0.23, high: 0.19 };
const IN_BAY = { small: 6, large: 4 };
const BLUE = '#2c64b4', DARK = '#234f8f', WALL = 0.004;
/** What is in them: steel, black, brass and white parts. */
const PARTS = ['#a9b0b6', '#4a4f56', '#ad9a6c', '#d9dcdc'];

/** Its front looks along x. */
function binShape({ long: l, wide: w, high: h }: Bin): THREE.BufferGeometry {
  const p = new Pieces(), lip = h * 0.45, slope = h * 0.75;
  const side = new THREE.Shape([[-l / 2, 0], [l / 2, 0], [l / 2, lip], [l / 2 - slope, h], [-l / 2, h]].map(([x, z]) => new THREE.Vector2(x, z)));
  for (const s of [-1, 1]) {
    p.add(new THREE.ExtrudeGeometry(side, { depth: WALL, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, s > 0 ? w / 2 : -w / 2 + WALL, 0), BLUE);
    p.box([l - slope, 0.01, 0.008], BLUE, [-slope / 2, s * (w / 2 - 0.004), h - 0.008]);
  }
  p.box([l, w - 0.006, 0.006], DARK).box([WALL, w - 0.006, h], BLUE, [-l / 2 + WALL / 2, 0, 0]).box([WALL, w - 0.006, lip], BLUE, [l / 2 - WALL / 2, 0, 0]);
  p.box([0.01, w, 0.008], BLUE, [l / 2 - 0.004, 0, lip - 0.008]);
  return p.sheet('x', patch(w * 0.62, lip * 0.56), '#f0f1ef', [l / 2, 0, lip * 0.48]).sheet('x', patch(w * 0.4, lip * 0.09), '#5b6168', [l / 2 + 0.0006, 0, lip * 0.56]).shape();
}

/** White, to be coloured: small parts that slope down to the front, with some lying on top every way. */
function heapShape({ long: l, wide: w, high: h }: Bin): THREE.BufferGeometry {
  const p = new Pieces(), next = rng(17), [nx, ny] = [15, 6], [a, b] = [l - 0.014, w - 0.012], grey = (v: number) => new THREE.Color().setScalar(v);
  const heap = new THREE.PlaneGeometry(a, b, nx, ny), { position } = heap.attributes, over = (x: number) => h * (0.4 - 0.16 * (x / l) - 0.1 * Math.max(0, x / l) ** 2);
  for (let i = 0; i < position.count; i++) position.setZ(i, over(position.getX(i)) + uniform(next, -0.006, 0.006));
  const rough = heap.toNonIndexed();
  rough.computeVertexNormals();
  p.add(rough, grey(0.72));
  for (let i = 0; i < 22; i++) {
    const x = uniform(next, -0.44, 0.44) * l, size = uniform(next, 0.006, 0.0095);
    p.add(new THREE.CylinderGeometry(size, size, size * 4.4, 5).rotateX((next() - 0.5) * 0.7).rotateZ(next() * 6).translate(x, uniform(next, -1, 1) * (b / 2 - 0.02), over(x) + size * 0.7), grey(uniform(next, 0.75, 1)));
  }
  return p.shape();
}

const kept = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => (kept.has(key) || kept.set(key, make()), kept.get(key)!);

export interface BinRow {
  /** The middle of a bay, the upper side of its board, and where its front is. */
  y: number;
  z: number;
  x: number;
  large: boolean;
}

/** Rows of bins, `share` of them there, in as many draws as there are sizes, twice. */
export function drawBins(parent: THREE.Object3D, rows: readonly BinRow[], share: number, depth: number, look: number): void {
  const next = rng(211 * look), scale = Math.min(1, (depth - 0.03) / SMALL.long);
  for (const large of [false, true]) {
    const bin = large ? LARGE : SMALL, n = large ? IN_BAY.large : IN_BAY.small, places: { at: THREE.Matrix4; tone: number }[] = [], heaps: THREE.Color[] = [];
    for (const row of rows.filter((r) => r.large === large)) for (let i = 0; i < n; i++) {
      const there = next() < share, x = row.x - uniform(next, 0.004, 0.014) - (bin.long * scale) / 2, yaw = uniform(next, -0.012, 0.012), color = PARTS[Math.floor(next() * PARTS.length)];
      if (!there) continue;
      places.push({ at: new THREE.Matrix4().makeRotationZ(yaw).scale(new THREE.Vector3(scale, 1, 1)).setPosition(x, row.y + (i - (n - 1) / 2) * (0.95 / n), row.z), tone: uniform(next, 0.93, 1.07) });
      heaps.push(new THREE.Color(color));
    }
    if (!places.length) continue;
    const parts = many(once(`heap ${large}`, () => heapShape(bin)), places, 0.6);
    heaps.forEach((c, i) => parts.setColorAt(i, c));
    parent.add(many(once(`bin ${large}`, () => binShape(bin)), places, 0.5), parts);
  }
}
