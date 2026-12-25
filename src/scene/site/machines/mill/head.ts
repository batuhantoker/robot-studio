/** The mill's head: the spindle with its nozzles and hoses, and the tall cover that rises over the roof with it. The nose is the origin, the spindle's axis is upright. */
import * as THREE from 'three';
import { HEAD } from '../../../../core/site/machines/mill';
import { PAINT, paint } from '../../paints';
import { bar, drum } from '../../shapes';
import { CAST, lit } from '../cnc/fused';
import { outline, sheet, slab, turnedBody } from '../cnc/plates';
import type { Spin } from '../cnc/spray';

const RING = 0.064;
const HOSE = (y: number) => new THREE.CatmullRomCurve3([[0.06, y - 0.027, 0.086], [0.076, y - 0.03, 0.05], [0.09, 0.1, -0.005], [0.065, 0.062, -0.05]].map(([a, b, c]) => new THREE.Vector3(a, b, c)));
/** The jets of the ring round the nose, by their turn about it. */
const ringed = (i: number, r: number, z: number): [number, number, number] => [r * Math.cos((i + 0.5) * (Math.PI / 3)), r * Math.sin((i + 0.5) * (Math.PI / 3)), z];

/** Where coolant comes out: two jets of the ring and the end of the hose, as seen from the nose. */
export const NOZZLES = [new THREE.Vector3(...ringed(2, RING - 0.006, 0.003)), new THREE.Vector3(...ringed(4, RING - 0.006, 0.003)), HOSE(HEAD.wide / 2).getPointAt(1).addScaledVector(HOSE(HEAD.wide / 2).getTangentAt(1), 0.022)];

/** The tool turns about an upright axis, and chips fly off all round it. */
export const TURNS: Spin = { across: new THREE.Vector3(1, 0, 0), aside: new THREE.Vector3(0, 1, 0), axis: new THREE.Vector3(0, 0, 1), chips: [0, 2 * Math.PI] };

/** Where the chain with its cables ends on the cover. */
export const CHAIN = { x: -0.225, y: -0.06 };

/** `cover` is how high it goes above the nose, `ways` how far behind the spindle the covers of the column's ways are. */
export function head(g: THREE.Group, cover: number, ways: number): void {
  const { front: f, back: b, wide } = HEAD, y = wide / 2, dark = PAINT.trim(), seam = PAINT.rubber();
  // The nose does not turn; the spindle in it does.
  turnedBody(g, [[0.045, 0.004], [0.052, 0.004], [0.054, 0.01], [0.054, 0.03], [0.07, 0.036], [0.07, 0.07], [0.082, 0.075], [0.082, 0.1]], lit(PAINT.alu(), 0.08), 0, 0, 40);
  turnedBody(g, [[RING - 0.006, 0.016], [RING + 0.014, 0.016], [RING + 0.016, 0.02], [RING + 0.016, 0.034], [RING - 0.006, 0.036]], lit(PAINT.steel(), 0.08), 0, 0, 40);
  for (let i = 0; i < 6; i++) bar(g, 0.0045, PAINT.alu(), ringed(i, RING + 0.006, 0.02), ringed(i, RING - 0.006, 0.003), 10);
  // The housing of the spindle, broken towards the nose, then the cover over motor and belt.
  sheet(g, 'y', outline([[-b, 0.1], [f - 0.045, 0.1], [f, 0.16], [f, 0.24], [-b, 0.24]]), [-y, y], CAST(), 0.01);
  slab(g, [-ways, -b + 0.01], [-0.12, 0.12], [0.13, 0.46], CAST(), 0.008);
  const plan = () => outline([[-b, -y], [f - 0.03, -y], [f, -y + 0.03], [f, y - 0.03], [f - 0.03, y], [-b, y]]), joints = [0.246, 0.52, 0.79, cover];
  for (let i = 0; i < 3; i++) sheet(g, 'z', plan(), [joints[i] + 0.002, joints[i + 1] - 0.001], dark, 0.006);
  for (const i of [-1, 1]) for (let k = 0; k < 6; k++) slab(g, [-0.16, -0.02], i < 0 ? [-y - 0.002, -y + 0.004] : [y - 0.004, y + 0.002], [cover - 0.2 + k * 0.022, cover - 0.19 + k * 0.022], seam, 0);
  slab(g, [CHAIN.x - 0.03, CHAIN.x + 0.03], [CHAIN.y - 0.045, CHAIN.y + 0.045], [cover - 0.002, cover + 0.016], PAINT.steel(), 0.003);
  // The motor's fan under a grille.
  drum(g, 0.1, 0.006, seam, -0.06, 0, cover, 0.1, 32);
  for (const r of [0.035, 0.065, 0.095]) g.add(ring(r, cover + 0.008));
  for (let k = 0; k < 4; k++) bar(g, 0.002, PAINT.steel(), [-0.06 - 0.1 * Math.cos((k * Math.PI) / 4), -0.1 * Math.sin((k * Math.PI) / 4), cover + 0.008], [-0.06 + 0.1 * Math.cos((k * Math.PI) / 4), 0.1 * Math.sin((k * Math.PI) / 4), cover + 0.008], 6);
  nozzle(g, y);
}

function ring(r: number, z: number): THREE.Mesh {
  const o = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0022, 6, 28), PAINT.steel());
  o.position.set(-0.06, 0, z);
  return o;
}

/** A coolant hose of plastic links, bent by hand to point at the tool; on the side the tool wheel doesn't come from. */
function nozzle(g: THREE.Group, y: number): void {
  const m = lit(PAINT.blue(), 0.15), at = HOSE(y);
  slab(g, [0.04, 0.079], [y - 0.045, y - 0.008], [0.08, 0.104], PAINT.steel(), 0.003);
  const n = Math.round(at.getLength() / 0.0125), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const o = new THREE.Mesh(new THREE.LatheGeometry([[0.0055, -0.0085], [0.0062, -0.006], [0.0083, -0.0035], [0.0086, 0], [0.0078, 0.003], [0.0062, 0.0045]].map(([r, z]) => new THREE.Vector2(r, z)), 14), m), t = (i + 0.5) / n;
    o.position.copy(at.getPointAt(t));
    o.quaternion.setFromUnitVectors(up, at.getTangentAt(t).negate());
    g.add(o);
  }
  const end = at.getPointAt(1), way = at.getTangentAt(1), tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0035, 0.028, 12), paint('#e08a2a', 0.5));
  tip.position.copy(end).addScaledVector(way, 0.008);
  tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), way);
  g.add(tip);
}
