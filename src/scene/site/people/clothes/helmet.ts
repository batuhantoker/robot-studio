/** A safety helmet in the frame of the head: a shell, a rim all round and a peak. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { ease } from '../body/follow';
import { type Field, reach } from '../mesh/field';
import type { Follow, Sheet } from '../mesh/sheet';

/** Flatter on top and steeper at the sides than a ball. */
const shell: Field = (x, y, z) => ((Math.hypot((x + 0.008) / 0.126, y / 0.106) ** 2.5 + (Math.abs(z - 0.05) / 0.116) ** 2.5) ** 0.4 - 1) * 0.11;
const COLUMNS = 16, UP = [0.1, 0.24, 0.4, 0.57, 0.75, 0.91];

/** Where its rim is, by the turn from ahead. */
export const helmetRim = (turn: number): number => 0.05 + 0.013 * Math.cos(turn);

export function helmet<P extends string>(sheet: Sheet<P>, place: (p: Vec3) => Vec3, follow: Follow, paint: P, inside: P): void {
  const o: Vec3 = [-0.008, 0, 0.05], turns = Array.from({ length: COLUMNS + 1 }, (_, c) => (Math.PI * c) / COLUMNS);
  const at = (turn: number, rise: number, out: number, drop: number): Vec3 => {
    const z = helmetRim(turn) + rise, e = Math.atan2(z - o[2], 0.11), d: Vec3 = [Math.cos(e) * Math.cos(turn), Math.cos(e) * Math.sin(turn), Math.sin(e)], r = reach(shell, o, d, 0.11);
    return [o[0] + r * d[0] + out * Math.cos(turn), turn > 3.14 ? 0 : r * d[1] + out * Math.sin(turn), z - drop];
  };
  const row = (of: (turn: number) => Vec3, shade = 1) => turns.map((t) => sheet.point(place(of(t)), follow, shade));
  const lip = (t: number) => 0.006 + 0.036 * ease((68 - (t * 180) / Math.PI) / 52);
  const rows = [
    row((t) => at(t, 0.045, -0.032, 0), 0.4), row((t) => at(t, 0.004, -0.007, 0), 0.6), row((t) => at(t, 0, lip(t) - 0.001, lip(t) * 0.24 + 0.002), 0.8), row((t) => at(t, 0, lip(t), lip(t) * 0.24)), row((t) => at(t, 0.0025, 0.0015, 0)), row((t) => at(t, 0.008, 0, 0)),
    ...UP.map((up) => row((t) => {
      const low = Math.atan2(helmetRim(t) + 0.008 - o[2], 0.11), e = low + (Math.PI / 2 - low) * up, d: Vec3 = [Math.cos(e) * Math.cos(t), t > 3.14 ? 0 : Math.cos(e) * Math.sin(t), Math.sin(e)], r = reach(shell, o, d, 0.12);
      return [o[0] + r * d[0], r * d[1], o[2] + r * d[2]];
    })),
  ];
  sheet.weave(rows, (r) => (r < 2 ? inside : paint));
  const crown = sheet.point(place([o[0], 0, o[2] + reach(shell, o, [0, 0, 1], 0.12)]), follow), last = rows[rows.length - 1];
  for (let c = 0; c < COLUMNS; c++) sheet.face(paint, [last[c], last[c + 1], crown], [[0, 0], [0, 0], [0, 0]]);
}
