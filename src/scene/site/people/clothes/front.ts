/** What closes a piece of clothing down the front: a zip, or a strip with buttons. The left half of it. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { type Field, reach } from '../mesh/field';
import type { Follow, Sheet } from '../mesh/sheet';

export interface Strip {
  /** Heights it goes from and to, half its width and how far it stands off the cloth (m). */
  top: number;
  low: number;
  half: number;
  off: number;
}

export function strip<P extends string>(sheet: Sheet<P>, f: Field, { top, low, half, off }: Strip, follow: (p: Vec3) => Follow, paint: P, buttons?: P): void {
  const n = Math.max(Math.round((top - low) / 0.034), 2), at = (y: number, z: number, out: number): Vec3 => [reach(f, [-0.01, y, z], [1, 0, 0], 0.13) + out - 0.01, y, z];
  const rows = Array.from({ length: n + 1 }, (_, r) => {
    const z = low + ((top - low) * r) / n;
    return [at(0, z, off), at(half, z, off), at(half + 0.001, z, -0.002)].map((p) => sheet.point(p, follow(p)));
  });
  sheet.weave(rows, () => paint);
  if (!buttons) return;
  for (let z = top - 0.03; z > low; z -= 0.085) {
    const middle = at(0, z, off + 0.0022), hub = sheet.point(middle, follow(middle));
    const round = [-90, -30, 30, 90].map((deg) => {
      const a = (deg * Math.PI) / 180, p = at(Math.abs(deg) === 90 ? 0 : 0.0055 * Math.cos(a), z + 0.0055 * Math.sin(a), off + 0.0012);
      return sheet.point(p, follow(p));
    });
    for (let i = 0; i < 3; i++) sheet.face(buttons, [hub, round[i], round[i + 1]], [[0, 0], [0, 0], [0, 0]]);
  }
}
