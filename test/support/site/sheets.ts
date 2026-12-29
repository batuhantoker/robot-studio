/** The triangles of a drawing, to measure on: how near they come to a point, and where two drawings run through each other. */
import * as THREE from 'three';

const CELL = 0.05;
const key = (x: number, y: number, z: number): number => (x + 200) * 160000 + (y + 200) * 400 + z + 200;

export class Sheets {
  readonly tris: readonly THREE.Triangle[];
  private readonly cells = new Map<number, number[]>();

  constructor(drawing: THREE.Object3D) {
    const tris: THREE.Triangle[] = [];
    drawing.updateWorldMatrix(true, true);
    drawing.traverse((o) => {
      const { geometry: g, matrixWorld } = o as THREE.Mesh;
      if (!g) return;
      const { index, attributes: { position } } = g, at = (i: number) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrixWorld);
      for (let i = 0; i < (index ?? position).count; i += 3) tris.push(new THREE.Triangle(at(i), at(i + 1), at(i + 2)));
    });
    this.tris = tris;
    tris.forEach((t, i) => this.over([t.a, t.b, t.c], 0, (k) => { const own = this.cells.get(k); if (own) own.push(i); else this.cells.set(k, [i]); }));
  }

  private over(points: readonly THREE.Vector3[], more: number, each: (key: number) => void): void {
    const [low, high] = [Math.min, Math.max].map((pick, i) => (['x', 'y', 'z'] as const).map((k) => Math.floor((pick(...points.map((p) => p[k])) + (i ? more : -more)) / CELL)));
    for (let x = low[0]; x <= high[0]; x++) for (let y = low[1]; y <= high[1]; y++) for (let z = low[2]; z <= high[2]; z++) each(key(x, y, z));
  }

  private near(points: readonly THREE.Vector3[], more = 0): Set<number> {
    const all = new Set<number>();
    this.over(points, more, (k) => this.cells.get(k)?.forEach((i) => all.add(i)));
    return all;
  }

  /** How far the nearest sheet is from a point (m); `far` if none is nearer than that. */
  from(p: readonly number[], far = 0.05): number {
    const at = new THREE.Vector3(...p), on = new THREE.Vector3();
    let least = far;
    for (const i of this.near([at], far)) least = Math.min(least, this.tris[i].closestPointToPoint(at, on).distanceTo(at));
    return least;
  }

  /** Where sides of these triangles come through the other drawing's, by at least `deep` on both sides (m). */
  through(other: Sheets, deep: number): THREE.Vector3[] {
    const hits: THREE.Vector3[] = [], n = new THREE.Vector3(), at = new THREE.Vector3(), bary = new THREE.Vector3();
    for (const { a, b, c } of this.tris) for (const [p, q] of [[a, b], [b, c], [c, a]]) for (const i of other.near([p, q])) {
      const t = other.tris[i];
      if (t.getArea() < 1e-9) continue;
      t.getNormal(n);
      const from = n.dot(p) - n.dot(t.a), to = n.dot(q) - n.dot(t.a);
      if (from * to >= 0 || Math.min(Math.abs(from), Math.abs(to)) < deep) continue;
      t.getBarycoord(at.lerpVectors(p, q, from / (from - to)), bary);
      if (Math.min(bary.x, bary.y, bary.z) > 0.01) hits.push(at.clone());
    }
    return hits;
  }
}
