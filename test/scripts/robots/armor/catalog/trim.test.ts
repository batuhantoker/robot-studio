/** Shapes drawn on an imported robot where its maker's model leaves something out. */
import { describe, expect, it } from 'vitest';
import { quatToMat } from '@/core/math/linear/transform';
// @ts-expect-error The build scripts are plain JavaScript.
import { rollers } from '../../../../../scripts/robots/armor/catalog/trim.mjs';

type Roller = [string, string, [number, number, number], [number, number, number], [number, number, number, number]];

describe('The rollers of a mecanum wheel', () => {
  const RADIUS = 0.0762;
  const wheel = (slant: number, count = 8): Roller[] => rollers({ radius: RADIUS, width: 0.07, thick: 0.015, count, slant });
  const along = (r: Roller) => { const R = quatToMat(r[4]); return [R[2], R[5], R[8]]; };

  it.each([1, -1])('run askew on the floor, by the way they slant (%d)', (slant) => {
    const [x, y, z] = along(wheel(slant).find((r) => r[3][2] < -0.06)!);
    expect([y / x, z]).toEqual([expect.closeTo(-slant, 6), expect.closeTo(0, 6)]);
  });

  it('reach the rim of the wheel, to a millimetre', () => {
    for (const r of wheel(1, 9)) {
      const [ax, , az] = along(r), [thick, , long] = r[2], [cx, , cz] = r[3];
      const outermost = Array.from({ length: 41 }, (_, k) => (k / 20 - 1) * long).map((s) => Math.hypot(cx + s * ax, cz + s * az) + thick * Math.sqrt(Math.max(1 - (s / long) ** 2, 0)));
      expect(Math.abs(Math.max(...outermost) - RADIUS)).toBeLessThan(0.001);
    }
  });
});
