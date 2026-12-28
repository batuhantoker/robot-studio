/** Goods that come and go with the pallet they are on: seen through more and more, in a few steps that all of them share. */
import * as THREE from 'three';
import { once } from '../paints';

const STEPS = 10;

interface Solid {
  material: THREE.Material | THREE.Material[];
  castShadow: boolean;
}
const solid = new WeakMap<THREE.Mesh, Solid>();
const shownAt = new WeakMap<THREE.Object3D, number>();

const thin = (m: THREE.Material, step: number): THREE.Material =>
  once(`${m.uuid} ${step}`, () => Object.assign(m.clone(), { transparent: true, opacity: (m.opacity * step) / STEPS, onBeforeCompile: m.onBeforeCompile }));

/** Show `part` of it, from 0 to 1; all of it without one. */
export function fade(object: THREE.Object3D, part = 1): void {
  const step = Math.round(part * STEPS), was = shownAt.get(object) ?? STEPS;
  if (step === was) return;
  shownAt.set(object, step);
  object.visible = step > 0;
  object.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const { material, castShadow } = solid.get(o) ?? { material: o.material, castShadow: o.castShadow };
    solid.set(o, { material, castShadow });
    o.material = step === STEPS ? material : Array.isArray(material) ? material.map((m) => thin(m, step)) : thin(material, step);
    o.castShadow = castShadow && step > STEPS / 2;
  });
}
