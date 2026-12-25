/** Sheet metal with holes in rows, as a picture on a plate: uprights that beams hook into, and panels that tools hang on. */
import * as THREE from 'three';
import type { Vec3 } from '../../../../core/math/linear/vec';
import { once, picture } from '../../paints';
import { block } from '../../shapes';

export interface Holes {
  /** Across and up from one hole to the next (m). */
  every: readonly [number, number];
  /** Drawn in a field of 64 x 64, over and over. */
  draw(g: CanvasRenderingContext2D): void;
}

const HOLES = {
  /** Two rows of slots up an upright, wider at the top, where the hooks go in. */
  slots: {
    every: [0.1, 0.05],
    draw(g) {
      for (const x of [16, 48]) {
        g.fillRect(x - 3.5, 14, 7, 34);
        g.fillRect(x - 5.5, 14, 11, 16);
      }
    },
  },
  /** One row of small ones, on the posts of a shelf. */
  dots: { every: [0.04, 0.05], draw: (g) => g.fillRect(24, 22, 16, 22) },
  squares: { every: [0.038, 0.038], draw: (g) => g.fillRect(24, 24, 16, 16) },
} satisfies Record<string, Holes>;

const material = (which: keyof typeof HOLES, color: string): THREE.Material =>
  once(`holes ${which} ${color}`, () => {
    const map = picture(`holes ${which}`, 64, 64, (g) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = '#15181c';
      HOLES[which].draw(g);
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, map });
  });

/** A box with holes in its sides that look along x. */
export function holed(parent: THREE.Object3D, size: Readonly<Vec3>, which: keyof typeof HOLES, color: string, x: number, y: number, z: number): THREE.Mesh {
  const o = block(parent, size, material(which, color), x, y, z), { position, normal, uv } = o.geometry.attributes, [du, dv] = HOLES[which].every;
  for (let i = 0; i < uv.count; i++) {
    const on = Math.abs(normal.getX(i)) > 0.5;
    uv.setXY(i, on ? (position.getY(i) + size[1] / 2) / du : 0.01, on ? (position.getZ(i) + size[2] / 2) / dv : 0.01);
  }
  return o;
}
