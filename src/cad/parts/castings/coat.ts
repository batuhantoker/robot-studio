/** Paint on a body's parts, as its design asks for it. */
import * as THREE from 'three';
import type { PaintDesign } from '../../../core/robot/schema/design/robot';
import type { MaterialClass } from '../../materials/classes/types';
import type { MaterialSet } from '../../materials/library';

const rgbOf = (hex: string) => {
  const c = new THREE.Color();
  c.setStyle(hex, THREE.SRGBColorSpace);
  c.convertLinearToSRGB();
  return [c.r, c.g, c.b, 1];
};

/** Applies a design paint to a part; the material class keeps teardown and the Materials look honest. */
export function coat(mesh: THREE.Mesh, mats: MaterialSet, paint: PaintDesign | undefined): void {
  if (!paint) return;
  const cls: MaterialClass = paint.finish ?? 'paint';
  const m = mats.finish(cls, rgbOf(paint.color));
  if (paint.roughness !== undefined) m.roughness = paint.roughness;
  if (paint.clearcoat !== undefined) m.clearcoat = paint.clearcoat;
  mesh.material = m;
  (mesh.userData.part as { material: MaterialClass }).material = cls;
}
