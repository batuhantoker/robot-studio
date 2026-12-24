/** The signal tower on a machine or a cell, its lamps set one by one. */
import * as THREE from 'three';
import { cylinder, paint } from './kit';

export interface StackLight {
  group: THREE.Group;
  /** Brightness of each lamp, 0..1. */
  set(red: number, amber: number, green: number): void;
}

/** An andon tower: green, amber, red from the bottom up, on a short pole. Base at the origin. */
export function stackLight(s: number): StackLight {
  const group = new THREE.Group();
  const r = 0.04 * s, seg = 0.07 * s, pole = 0.1 * s;
  const dark = paint('#26292d', 0.5, 0.5);
  const stem = cylinder(r * 0.32, pole, dark, 12);
  stem.position.z = pole / 2;
  group.add(stem);
  const lamps = (['#2fb35a', '#f4a51c', '#e5352b'] as const).map((c, i) => {
    const m = paint(c, 0.3, 0, { emissive: c, emissiveIntensity: 0 });
    const lamp = cylinder(r, seg * 0.94, m, 24);
    lamp.position.z = pole + seg * (i + 0.5);
    group.add(lamp);
    return { m, on: new THREE.Color(c), off: new THREE.Color(c).multiplyScalar(0.32) };
  });
  const cap = cylinder(r, seg * 0.35, dark, 24);
  cap.position.z = pole + seg * 3 + seg * 0.175;
  group.add(cap);
  return {
    group,
    set(red, amber, green) {
      [green, amber, red].forEach((v, i) => {
        const l = lamps[i];
        l.m.color.copy(l.off).lerp(l.on, v);
        l.m.emissiveIntensity = 1.6 * v;
      });
    },
  };
}
