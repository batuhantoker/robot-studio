/** A metal block after the press: drawn in towards the top, with the seam where the tools met, a rim, and a boss in the middle. */
import * as THREE from 'three';
import type { Good } from '../../../core/site/goods';
import { LOWER } from '../../../core/site/machines/press/size';
import { rounded } from '../machines/cnc/plates';
import { paint } from '../paints';
import { drum } from '../shapes';

const METAL = () => paint('#bcc2c8', 0.36, 0.78), SHADE = () => paint('#8d949b', 0.5, 0.7);
/** How much thinner the metal gets under the press (m). */
export const SQUEEZED = 0.008;

/** A plate with round corners from one height to another that is `by` smaller all round at its top; `hole` is a border that is left. */
function tapered(g: THREE.Group, [l, w]: readonly [number, number], [low, high]: readonly [number, number], by: number, m: THREE.Material, hole = 0): void {
  const half = (cut: number): [[number, number], [number, number]] => [[cut - l / 2, l / 2 - cut], [cut - w / 2, w / 2 - cut]], shape = rounded(new THREE.Shape(), ...half(0), 0.01);
  if (hole) shape.holes.push(rounded(new THREE.Path(), ...half(hole), 0.006));
  const solid = new THREE.ExtrudeGeometry(shape, { depth: high - low, bevelEnabled: false, curveSegments: 5 }), at = solid.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const up = at.getZ(i) / (high - low);
    at.setXYZ(i, at.getX(i) * (1 - (2 * by * up) / l), at.getY(i) * (1 - (2 * by * up) / w), low + at.getZ(i));
  }
  solid.computeVertexNormals();
  const o = new THREE.Mesh(solid, m);
  o.castShadow = o.receiveShadow = true;
  g.add(o);
}

export function pressed([l, w, h]: Good['size']): THREE.Group {
  const g = new THREE.Group(), m = METAL(), seam = LOWER.nest, top = h - SQUEEZED, floor = top - 0.007, body = [l - 0.003, w - 0.003] as const;
  tapered(g, body, [0, seam], 0, m);
  tapered(g, [l, w], [seam - 0.0008, seam + 0.0008], 0, SHADE());
  tapered(g, body, [seam, floor], 0.004, m);
  const above = [body[0] - 0.008, body[1] - 0.008] as const;
  tapered(g, above, [floor, top], 0.001, m, 0.007);
  tapered(g, [above[0] - 0.012, above[1] - 0.012], [floor, floor + 0.0004], 0, SHADE());
  drum(g, 0.0105, h - floor - 0.0015, m, 0, 0, floor, 0.0092, 36);
  drum(g, 0.0092, 0.0015, m, 0, 0, h - 0.0015, 0.008, 36);
  drum(g, 0.0042, 0.0003, SHADE(), 0, 0, h - 0.0002, 0.0042, 24);
  return g;
}
