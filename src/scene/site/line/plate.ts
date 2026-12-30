/** Draws a plate with the name of a box: white on its colour, on both of its sides. */
import * as THREE from 'three';
import { PAINT, once, picture } from '../paints';
import { block } from '../shapes';

/** Of the plate (m). */
const PLATE = { wide: 1.7, high: 0.36 };
/** Of its picture, the letters on it, and how long they may get together (px). */
const PX = { wide: 1020, high: 216, letters: 128, long: 940 };

/** Where it goes: along the box, so far from its middle to each side, and how high up; and how wide it may be. */
export interface On {
  x?: number;
  y: number;
  z?: number;
  most?: number;
}

export function plate(group: THREE.Group, words: string, color: string, { x = 0, y, z = 2.3, most = Infinity }: On): void {
  const m = once(`name plate ${words}`, () => new THREE.MeshStandardMaterial({ roughness: 0.5, map: picture(`name plate ${words}`, PX.wide, PX.high, (g) => {
    const letters = (px: number) => { g.font = `600 ${px}px "Helvetica Neue", Arial, sans-serif`; };
    g.fillStyle = color;
    g.fillRect(0, 0, PX.wide, PX.high);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    letters(PX.letters);
    letters(PX.letters * Math.min(1, PX.long / g.measureText(words).width));
    g.fillText(words, PX.wide / 2, PX.high / 2 + 6);
  }) }));
  const by = Math.min(1, most / PLATE.wide), [wide, high] = [PLATE.wide * by, PLATE.high * by];
  for (const s of [1, -1]) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(wide, high).rotateX(Math.PI / 2).rotateZ(s > 0 ? Math.PI : 0), m);
    o.position.set(x, s * (y + 0.013), z + high / 2);
    o.receiveShadow = true;
    block(group, [wide + 0.03, 0.012, high + 0.03], PAINT.trim(), x, s * (y + 0.006), z - 0.015);
    group.add(o);
  }
}
