/** The loads of a pallet rack, each kind one shape that all racks share. */
import * as THREE from 'three';
import type { Vec3 } from '../../../../core/math/linear/vec';
import { rng, uniform } from '../../../../core/math/random/rng';
import { LOADS, type LoadId, type RackSet, type Slot, slotsOf } from '../../../../core/site/storage/parts/loads';
import { PALLET } from '../../../../core/site/storage/parts/stack';
import { Pieces, many, patch } from '../../goods/pieces';
import { palletPieces } from '../pallet';

/** Cardboard, by how light it is. */
const card = (light: number) => new THREE.Color().setHSL(0.088, 0.42, light, THREE.SRGBColorSpace);

function box(p: Pieces, [l, w, h]: Vec3, at: Vec3, light: number, next: () => number, tape = 0.05): void {
  const [x, y, z] = at, yaw = uniform(next, -0.012, 0.012), side = next() < 0.5 ? 'x' : '-x', s = side === 'x' ? 1 : -1;
  p.box([l, w, h], card(light), at, yaw);
  p.sheet('z', patch(l * 0.98, tape), card(light - 0.11), [x, y, z + h]);
  for (const e of [1, -1]) p.sheet(e > 0 ? 'x' : '-x', patch(tape, h * 0.2, 0, -h * 0.1), card(light - 0.11), [x + e * (l / 2 + 0.001), y, z + h]);
  if (next() < 0.7) p.sheet(side, patch(w * 0.34, h * 0.3), '#eceeec', [x + s * (l / 2 + 0.002), y + w * 0.15, z + h * 0.6]);
}

/** Layers of boxes side by side. */
function layers(p: Pieces, n: number, [nx, ny]: readonly [number, number], size: Vec3, next: () => number): void {
  for (let k = 0; k < n * nx * ny; k++) {
    const layer = Math.floor(k / (nx * ny)), i = k % nx, j = Math.floor(k / nx) % ny;
    box(p, size, [(i - (nx - 1) / 2) * (size[0] + 0.012) + uniform(next, -0.004, 0.004), (j - (ny - 1) / 2) * (size[1] + 0.008), PALLET.high + layer * size[2]], uniform(next, 0.59, 0.66), next);
  }
}

const LOADED: Record<LoadId, (p: Pieces, n: number, next: () => number) => void> = {
  carton: (p, n, next) => layers(p, n, [2, 2], [0.5, 0.4, LOADS.carton.high], next),
  large: (p, n, next) => layers(p, n, [2, 1], [0.58, 0.76, LOADS.large.high], next),
  tote(p, n) {
    const [body, rim, inside] = n % 2 ? ['#2c64b4', '#3a72c2', '#16335c'] : ['#5d666f', '#6d767f', '#2a2f35'];
    for (let k = 0; k < 4 * n; k++) {
      const [x, y, z] = [(k % 2 ? 1 : -1) * 0.302, (Math.floor(k / 2) % 2 ? 1 : -1) * 0.202, PALLET.high + Math.floor(k / 4) * LOADS.tote.high], h = LOADS.tote.high;
      p.box([0.566, 0.366, h - 0.02], body, [x, y, z]).box([0.6, 0.4, 0.02], rim, [x, y, z + h - 0.02]).box([0.59, 0.39, 0.008], body, [x, y, z + h - 0.056]);
      p.box([0.55, 0.35, 0.002], inside, [x, y, z + h]);
      for (const s of [-1, 1]) p.sheet(s > 0 ? 'x' : '-x', patch(0.105, 0.06), '#e4e7ea', [x + s * 0.283, y, z + h * 0.42]);
    }
  },
  // A tray of strong cardboard with a lid and two straps.
  crate(p, _, next) {
    const h = LOADS.crate.high, light = 0.58;
    p.box([1.16, 0.76, h - 0.002], card(light), [0, 0, PALLET.high]).box([1.18, 0.78, 0.13], card(light + 0.05), [0, 0, PALLET.high + h - 0.13]);
    for (const x of [-0.32, 0.32]) p.box([0.016, 0.785, h + 0.002], '#2b2f34', [x, 0, PALLET.high]);
    p.sheet('x', patch(0.21, 0.15), '#eceeec', [0.58, uniform(next, -0.15, 0.15), PALLET.high + h * 0.55]);
  },
};

const kept = new Map<string, THREE.BufferGeometry>();

/** A pallet with so many layers on it. */
function shapeOf(what: LoadId, n: number): THREE.BufferGeometry {
  const key = `${what} ${n}`;
  if (!kept.has(key)) {
    const p = palletPieces(new Pieces(), n + 3, false);
    LOADED[what](p, n, rng(n * 31 + what.length));
    kept.set(key, p.shape());
  }
  return kept.get(key)!;
}

const placed = ({ x, y, z, yaw }: Slot, turned: boolean): THREE.Matrix4 => new THREE.Matrix4().makeRotationZ(yaw + (turned ? Math.PI : 0)).setPosition(x, y, z);

/** Every load that is only looked at. */
export function drawLoads(parent: THREE.Object3D, set: RackSet): void {
  const by = new Map<string, Slot[]>(), next = rng(61 * set.look);
  for (const s of slotsOf(set)) if (s.load && !s.open) by.set(`${s.load.what} ${s.load.layers}`, [...(by.get(`${s.load.what} ${s.load.layers}`) ?? []), s]);
  for (const slots of by.values()) parent.add(many(shapeOf(slots[0].load!.what, slots[0].load!.layers), slots.map((s) => ({ at: placed(s, next() < 0.5), tone: uniform(next, 0.9, 1.08) }))));
}
