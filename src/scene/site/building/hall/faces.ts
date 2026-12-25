/** The large faces of a hall: flat pieces round holes, with a picture in metres, that know how far it is to the next corner of the room. */
import * as THREE from 'three';
import type { Vec3 } from '../../../../core/math/linear/vec';
import type { HallSet } from '../../../../core/site/building/parts/shell';

/** Along a face, and up it. */
export interface Hole {
  from: number;
  to: number;
  low: number;
  high: number;
}

type Point = readonly [u: number, v: number];

/** Where a face is cut, from its first bend to its last: at its bends, and at the edges of its holes between them. */
function cuts(bends: readonly number[], edges: readonly number[]): number[] {
  const [first, last] = [Math.min(...bends), Math.max(...bends)];
  return [...new Set([...bends, ...edges.filter((e) => e > first && e < last)])].sort((a, b) => a - b);
}

export class Faces {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly room: number[] = [];

  constructor(private readonly set: HallSet) {}

  /** A piece with its corners anticlockwise for whoever looks at it, where each is in the picture (m), and how high the room is there. */
  piece(corners: readonly Vec3[], picture: readonly Point[], highs?: readonly number[]): this {
    const { length, width, height, walls } = this.set, sign = walls === 'back' ? -1 : 1;
    const [a, b, , d] = corners.map((c) => new THREE.Vector3(...c)), flat = b.sub(a).cross(d.sub(a)).normalize().toArray();
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.position.push(...corners[i]);
      this.normal.push(...flat);
      this.uv.push(...picture[i]);
      this.room.push(length / 2, width / 2, sign * (highs?.[i] ?? height));
    }
    return this;
  }

  /**
   * All of a face but its holes: `at` places a point of it, seen from the side where `u` runs to the right and `v` up.
   * It has its bends at `us` and `vs`; its upper edge may follow `top` instead of the last of `vs`.
   */
  face(at: (u: number, v: number) => Vec3, us: readonly number[], vs: readonly number[], holes: readonly Hole[] = [], top?: (u: number) => number): this {
    const across = cuts(us, holes.flatMap((h) => [h.from, h.to])), up = cuts(vs, holes.flatMap((h) => [h.low, h.high]));
    for (let i = 1; i < across.length; i++) for (let j = 1; j < up.length; j++) {
      const [a, b, lo] = [across[i - 1], across[i], up[j - 1]], last = j === up.length - 1;
      const hi = (u: number) => (top ? Math.max(lo, last ? top(u) : Math.min(up[j], top(u))) : up[j]);
      if (Math.max(hi(a), hi(b)) <= lo + 1e-6) continue;
      const u = (a + b) / 2, v = lo + 1e-4;
      if (holes.some((h) => u > h.from && u < h.to && v > h.low && v < h.high)) continue;
      const points: Point[] = [[a, lo], [b, lo], [b, hi(b)], [a, hi(a)]];
      this.piece(points.map(([p, q]) => at(p, q)), points, top && points.map(([p]) => top(p)));
    }
    return this;
  }

  /** How many corners its triangles have so far. */
  get count(): number {
    return this.position.length / 3;
  }

  mesh(material: THREE.Material): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv', 'room'] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(this[name], name === 'uv' ? 2 : 3));
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    return mesh;
  }
}
