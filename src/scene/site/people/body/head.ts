/** The head and the neck as one skin, its points close together where the face is. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { type Field, reach, through } from '../mesh/field';
import type { Follow, Sheet } from '../mesh/sheet';

/** Round the head from the middle of the face to the back, in degrees. */
const TURNS = [0, 3.2, 6.6, 10.4, 14.6, 19.2, 24.4, 30.2, 36.6, 43.6, 51.5, 60.5, 70.5, 81, 92, 103.5, 115, 127, 139.5, 152.5, 166, 180];
/** Rows from the crown down, as heights over the middle of the ears: in the face, at the side and behind. */
const ROWS: readonly (readonly [number, number, number])[] = [
  [0.128, 0.128, 0.128], [0.118, 0.12, 0.12], [0.102, 0.108, 0.108], [0.084, 0.094, 0.094], [0.066, 0.079, 0.079], [0.051, 0.065, 0.065], [0.0395, 0.053, 0.052], [0.031, 0.043, 0.041], [0.0235, 0.034, 0.031],
  [0.016, 0.026, 0.022], [0.0095, 0.019, 0.014], [0.003, 0.012, 0.007], [-0.004, 0.005, 0], [-0.0115, -0.002, -0.006], [-0.019, -0.009, -0.012], [-0.0255, -0.016, -0.018], [-0.0315, -0.023, -0.023], [-0.038, -0.03, -0.028], [-0.0445, -0.0365, -0.033],
  [-0.0505, -0.0425, -0.038], [-0.0555, -0.0485, -0.043], [-0.061, -0.0545, -0.048], [-0.068, -0.06, -0.053], [-0.0765, -0.0655, -0.058], [-0.0855, -0.071, -0.063], [-0.096, -0.077, -0.068], [-0.112, -0.083, -0.0735], [-0.148, -0.0895, -0.08],
];
/** The rows from under the chin down the neck and out over the shoulders. */
const NECK: readonly (readonly [number, number, number])[] = [[-0.11, -0.099, -0.09], [-0.122, -0.11, -0.102], [-0.138, -0.121, -0.114], [-0.156, -0.131, -0.126], [-0.175, -0.141, -0.137], [-0.194, -0.151, -0.147], [-0.212, -0.16, -0.156]];

export interface HeadGrid {
  /** From the crown down and from the middle of the face to the back, over the left side; in the head's own frame and size. */
  at: Vec3[][];
}

/** What a point under a turn round the head has, between what the face, the side and the back have. */
const mixed = ([front, side, back]: readonly [number, number, number], turn: number): number => {
  const c = Math.cos(turn), f = Math.max(c, 0) ** 1.5, b = Math.max(-c, 0) ** 1.5;
  return front * f + back * b + side * (1 - f - b);
};

export function headGrid(f: Field): HeadGrid {
  const middle = through([-0.2, -0.1, 0, 0.05], [-0.048, -0.032, 0, 0]);
  const turns = TURNS.map((d) => (d * Math.PI) / 180);
  const head = ROWS.map((row) => turns.map((turn): Vec3 => {
    // Seen from between the ears, so that brow, nose and lips are met square on.
    const z = mixed(row, turn), far = 0.105 - 0.028 * Math.sin(turn) ** 2, flat = Math.sqrt(Math.max(1 - ((z - 0.04) / 0.0905) ** 2, 0.003));
    const up = z > 0.04 ? Math.atan2(z - 0.005, far * flat) : Math.atan2(z - 0.005, far), c = Math.cos(up), d: Vec3 = [c * Math.cos(turn), c * Math.sin(turn), Math.sin(up)], r = reach(f, [0, 0, 0.005], d, 0.1);
    return [r * d[0], turn > 3.14 ? 0 : r * d[1], 0.005 + r * d[2]];
  }));
  const neck = NECK.map((row, i) => turns.map((turn): Vec3 => {
    const z = mixed(row, turn), o: Vec3 = [i ? middle(z) : -0.01, 0, z], d: Vec3 = [Math.cos(turn), Math.sin(turn), 0], r = reach(f, o, d, 0.055);
    return [o[0] + r * d[0], turn > 3.14 ? 0 : r * d[1], z];
  }));
  return { at: [...head, ...neck] };
}

/** Put it on the shoulders: `place` brings a point from the head's frame to the body's. */
export function head<P extends string>(sheet: Sheet<P>, grid: HeadGrid, place: (p: Vec3) => Vec3, follow: (p: Vec3) => Follow, paint: (row: number, column: number) => P | null): number[][] {
  const crown = sheet.point(place([-0.01, 0, 0.1305]), follow([0, 0, 0.13]));
  const rows = grid.at.map((row) => row.map((p) => sheet.point(place(p), follow(p))));
  const up = [...rows].reverse(), n = rows.length;
  sheet.weave(up, (r, c) => paint(n - 2 - r, c));
  for (let c = 0; c + 1 < rows[0].length; c++) {
    const p = paint(-1, c);
    if (p) sheet.face(p, [rows[0][c], rows[0][c + 1], crown], [[0, 0], [0, 0], [0, 0]]);
  }
  return rows;
}
