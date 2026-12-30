import { expect, it } from 'vitest';
import { norm } from '@/core/math/linear/vec';
import { outside } from '@/core/site/products/car/body/surface';
import { PANELS, type PanelId } from '@/core/site/products/car/panels';

const IDS = Object.keys(PANELS) as PanelId[];

it('has twenty panels, each with a name of its own and a box round where it is held', () => {
  expect(IDS.length).toBe(20);
  expect(new Set(IDS.map((id) => PANELS[id].label)).size).toBe(20);
  for (const id of IDS) {
    const { mass, size, at, hold } = PANELS[id], [x, y, z] = hold.p;
    expect([id, mass > 0, norm(hold.n)]).toEqual([id, true, expect.closeTo(1, 6)]);
    const past = [Math.abs(x - at[0]) - size[0] / 2, Math.abs(y - at[1]) - size[1] / 2, at[2] - z, z - at[2] - size[2]];
    expect([id, past.filter((v) => v > 0.002)]).toEqual([id, []]);
  }
});

it('is held from outside', () => {
  // A wheel stands out of the sheets, and a gripper for the floor comes from above, through where the roof will be.
  for (const id of IDS.filter((i) => i !== 'floor' && !i.startsWith('wheel'))) {
    const { p, n } = PANELS[id].hold;
    expect([id, outside(p)]).toEqual([id, expect.closeTo(0, 3)]);
    expect(outside([p[0] + 0.05 * n[0], p[1] + 0.05 * n[1], p[2] + 0.05 * n[2]])).toBeGreaterThan(0.03);
  }
});

it('has a right side that is the mirror of the left one', () => {
  for (const id of IDS.filter((i) => i.endsWith('-left'))) {
    const left = PANELS[id], right = PANELS[id.replace('-left', '-right') as PanelId];
    expect(right).toMatchObject({ mass: left.mass, size: left.size, at: [left.at[0], -left.at[1], left.at[2]] });
    expect([right.hold.p, right.hold.n]).toEqual([left.hold.p, left.hold.n].map(([x, y, z]) => [x, -y, z]));
  }
  for (const id of IDS.filter((i) => !/-(left|right)$/.test(i))) expect([id, PANELS[id].at[1], PANELS[id].hold.p[1]]).toEqual([id, 0, 0]);
});
