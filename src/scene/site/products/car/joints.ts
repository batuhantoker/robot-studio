/** What joins the panels: the marks a weld gun leaves, and the glue on a pane. */
import type * as THREE from 'three';
import { type Vec3, add, cross, scale } from '../../../../core/math/linear/vec';
import { BEAD } from '../../../../core/site/products/car/joints/flanges';
import { type Pane, glueLines } from '../../../../core/site/products/car/joints/glue';
import { type Spot, weldSpots } from '../../../../core/site/products/car/joints/spots';
import { Sheet } from './sheet/sheet';

/** Half as wide as a spot is, and so far over the sheet that it can be seen (m). */
const SPOT = 0.0055, OVER = 0.0005;

export function spots(m: THREE.Material, all: readonly Pick<Spot, 'p' | 'n' | 'free'>[] = weldSpots()): THREE.Mesh[] {
  const s = new Sheet();
  for (const { p, n, free } of all) {
    const at = add(p, scale(n, OVER)), aside = cross(n, free), middle = s.corner(at, n);
    const ring = Array.from({ length: 6 }, (_, k) => s.corner(add(at, add(scale(free, SPOT * Math.cos((k * Math.PI) / 3)), scale(aside, SPOT * Math.sin((k * Math.PI) / 3)))), n, 0.7));
    ring.forEach((c, k) => s.tri(middle, c, ring[(k + 1) % 6]));
  }
  return [s.mesh(m)];
}

/** A bead with a sharp ridge, as a notched nozzle leaves it. Its sides are drawn step by step from where it begins: 12 numbers of the index a step. */
export function bead(pane: Pane, m: THREE.Material): THREE.Mesh[] {
  const s = new Sheet(), dabs = glueLines()[pane], rows = [...dabs, dabs[0]].map(({ p, n, way }) => {
    const aside = cross(way, n), foot = (k: number): Vec3 => add(p, scale(aside, (k * BEAD.wide) / 2)), top = add(p, scale(n, BEAD.high));
    return [1, -1].flatMap((k) => { const out = add(scale(aside, 0.8 * k), scale(n, 0.6)); return [s.corner(foot(k), out, 0.8), s.corner(top, out)]; });
  });
  for (let i = 1; i < rows.length; i++) for (const k of [0, 2]) s.strip([rows[i - 1][k], rows[i][k]], [rows[i - 1][k + 1], rows[i][k + 1]]);
  return [s.mesh(m)];
}
