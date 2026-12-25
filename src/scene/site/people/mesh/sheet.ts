/** A mesh while it grows: points that follow bones, and faces that have a paint. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { mirrored } from '../bones';

/** The bones a point goes with, and how much with each. */
export type Follow = readonly (readonly [bone: number, share: number])[];
export type Uv = readonly [number, number];

export interface Face<P> {
  paint: P;
  points: readonly number[];
  uv: readonly Uv[];
}

const halves = (follow: Follow): Follow => {
  const sum = new Map<number, number>();
  for (const [bone, share] of follow) for (const b of [bone, mirrored(bone)]) sum.set(b, (sum.get(b) ?? 0) + share / 2);
  return [...sum];
};

export class Sheet<P extends string> {
  readonly at: Vec3[] = [];
  readonly follow: Follow[] = [];
  /** Below 1 where little light gets to. */
  readonly shade: number[] = [];
  /** Another paint mixed into that of the faces round a point. */
  readonly tint = new Map<number, readonly [P, number]>();
  readonly faces: Face<P>[] = [];

  point(p: Vec3, follow: Follow, shade = 1): number {
    this.follow.push(follow);
    this.shade.push(shade);
    return this.at.push(p) - 1;
  }

  /** A face with its corners against the clock, seen from outside; corners that are the same point fall together. */
  face(paint: P, points: readonly number[], uv: readonly Uv[]): void {
    const keep = points.map((p, i) => p !== points[(i + 1) % points.length]);
    if (keep.filter(Boolean).length > 2) this.faces.push({ paint, points: points.filter((_, i) => keep[i]), uv: uv.filter((_, i) => keep[i]) });
  }

  /** Faces between rows of points; seen from outside the rows go up and the points in them to the right. */
  weave(rows: readonly (readonly number[])[], paint: (row: number, column: number) => P | null, uv: (row: number, column: number) => Uv = () => [0, 0]): void {
    for (let r = 0; r + 1 < rows.length; r++) {
      for (let c = 0; c + 1 < rows[r].length; c++) {
        const p = paint(r, c), corners = [[r, c], [r, c + 1], [r + 1, c + 1], [r + 1, c]] as const;
        const ids = corners.map(([i, j]) => rows[i][j]);
        if (p && ids.every((i) => i >= 0)) this.face(p, ids, corners.map(([i, j]) => uv(i, j)));
      }
    }
  }

  /** All faces from number `from` on once more, on the other side of the body. */
  mirror(from = 0, uv: (uv: Uv) => Uv = (x) => x): void {
    const twin = new Map<number, number>(), middle = new Set<number>();
    const other = (i: number): number => {
      const [x, y, z] = this.at[i];
      if (Math.abs(y) < 1e-7) {
        // On the middle line it goes with both sides alike.
        if (!middle.has(i)) this.follow[i] = halves(this.follow[i]);
        middle.add(i);
        return i;
      }
      if (!twin.has(i)) {
        twin.set(i, this.point([x, -y, z], this.follow[i].map(([b, s]) => [mirrored(b), s] as const), this.shade[i]));
        const tint = this.tint.get(i);
        if (tint) this.tint.set(twin.get(i)!, tint);
      }
      return twin.get(i)!;
    };
    for (const f of this.faces.slice(from)) this.faces.push({ paint: f.paint, points: f.points.map(other).reverse(), uv: f.uv.map(uv).reverse() });
  }

  /** Which way each point looks: the mean of its faces, by their angle there. */
  normals(): Vec3[] {
    const sum = this.at.map((): Vec3 => [0, 0, 0]);
    for (const { points } of this.faces) {
      for (let i = 0; i < points.length; i++) {
        const o = this.at[points[i]], a = this.at[points[(i + 1) % points.length]], b = this.at[points[(i + points.length - 1) % points.length]];
        const ux = a[0] - o[0], uy = a[1] - o[1], uz = a[2] - o[2], vx = b[0] - o[0], vy = b[1] - o[1], vz = b[2] - o[2];
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, cross = Math.hypot(x, y, z);
        if (cross < 1e-14) continue;
        const angle = Math.atan2(cross, ux * vx + uy * vy + uz * vz) / cross, n = sum[points[i]];
        n[0] += x * angle;
        n[1] += y * angle;
        n[2] += z * angle;
      }
    }
    return sum.map(([x, y, z]) => {
      const n = Math.hypot(x, y, z) || 1;
      return [x / n, y / n, z / n];
    });
  }
}
