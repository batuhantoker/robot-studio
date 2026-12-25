/** What cutting tools are made of: bright and blackened steel, coated carbide, and flutes that wind up a shank. */
import * as THREE from 'three';
import { paint } from '../../paints';
import { lit } from './fused';
import { turnedBody } from './plates';

export const bright = () => lit(paint('#b4b9bf', 0.3, 0.85), 0.1);
export const black = () => lit(paint('#4a4f55', 0.4, 0.6), 0.1);
export const gold = () => lit(paint('#d8b04a', 0.3, 0.8), 0.15);

/** A cutter whose `flutes` wind up along it, from its tip at -`long`. */
export function fluted(g: THREE.Group, r: number, flutes: number, long: number, cut: number, shank: number, m: THREE.Material, point = 0): void {
  const rows = 20, round = 36, geometry = new THREE.CylinderGeometry(r, r, cut, round, rows).rotateX(Math.PI / 2), p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.hypot(x, y);
    if (d < 1e-6) continue;
    const a = Math.atan2(y, x) * flutes + ((z + cut / 2) / r) * 0.62 * flutes, groove = Math.max(0, Math.sin(a)) ** 0.6;
    const k = (1 - 0.36 * groove) * (d / r);
    p.setXYZ(i, (x / d) * r * k, (y / d) * r * k, z);
  }
  geometry.computeVertexNormals();
  const o = new THREE.Mesh(geometry, m);
  o.position.z = -long + point + cut / 2;
  g.add(o);
  if (point) turnedBody(g, [[0, -long], [r * 0.98, -long + point]], m);
  turnedBody(g, [[r, -long + point + cut], [r, -shank]], m);
}
