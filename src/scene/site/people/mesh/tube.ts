/** Round things along a line: fingers, bands, a neck of a shirt. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import type { Follow, Sheet, Uv } from './sheet';

export interface Hoop {
  at: Vec3;
  /** Two directions square to the line, the second to the left of the first as the line comes toward the viewer. */
  one: Vec3;
  two: Vec3;
  /** How far it goes along both, and against the second if that differs. */
  a: number;
  b: number;
  under?: number;
}

export const hoopPoint = ({ at, one, two, a, b, under = b }: Hoop, turn: number): Vec3 => {
  const c = Math.cos(turn) * a, s = Math.sin(turn) * (Math.sin(turn) > 0 ? b : under);
  return [at[0] + c * one[0] + s * two[0], at[1] + c * one[1] + s * two[1], at[2] + c * one[2] + s * two[2]];
};

/** A skin over hoops; `tip` closes the end the line goes to. Gives the points, hoop by hoop. */
export function tube<P extends string>(sheet: Sheet<P>, hoops: readonly Hoop[], round: number, follow: (hoop: number, p: Vec3) => Follow, paint: P | ((row: number, column: number) => P | null), tip?: Vec3, uv?: (row: number, column: number) => Uv): number[][] {
  const rows = hoops.map((h, i) => Array.from({ length: round }, (_, c) => {
    const p = hoopPoint(h, (2 * Math.PI * c) / round);
    return sheet.point(p, follow(i, p));
  }));
  const of = typeof paint === 'string' ? () => paint : paint;
  sheet.weave(rows.map((r) => [...r, r[0]]), of, uv);
  if (tip) {
    const last = rows[rows.length - 1], end = sheet.point(tip, follow(hoops.length - 1, tip));
    last.forEach((id, c) => {
      const p = of(rows.length - 1, c);
      if (p) sheet.face(p, [id, last[(c + 1) % round], end], [[0, 0], [0, 0], [0, 0]]);
    });
  }
  return rows;
}
