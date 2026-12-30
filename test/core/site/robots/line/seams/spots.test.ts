/** How a gun is held at the spots of a car: square to the sheets, its back past their edge, and out again the same way. */
import { describe, expect, it } from 'vitest';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { matVec } from '@/core/math/linear/mat3';
import { applyTransform, compose, invert } from '@/core/math/linear/transform';
import { type Vec3, dot, norm, sub } from '@/core/math/linear/vec';
import { CAR } from '@/core/site/products/car/car';
import { weldSpots } from '@/core/site/products/car/joints/spots';
import { Berth } from '@/core/site/robots/line/berth';
import { Spots } from '@/core/site/robots/line/seams/spots';
import { bigArm } from '../../../../../support/site/car/big';

const arm = bigArm({ x: 0, y: 2.5, yaw: -Math.PI / 2 }, 0.6), berth = new Berth(arm, { x: 0, y: 0, yaw: 0 }, [0], CAR), spots = new Spots(arm, berth, () => true);
const LEFT = weldSpots().flatMap((s, i) => (s.id.includes('left') ? [i] : [])), back = invert(berth.units[0]);

/** Where the tool is on the car: its working end, which way it points, and to which side its back is. */
function on(q: readonly number[]): { p: Vec3; way: Vec3; side: Vec3 } {
  const { tip } = chainFrames(arm.chain, q), t = compose(back, compose(arm.base, tip)), way = matVec(t.R, arm.tool.approach);
  return { p: applyTransform(t, arm.tool.approach.map((v) => v * arm.tool.beyond) as Vec3), way, side: matVec(t.R, arm.tool.side) };
}
const held = (i: number, turn = 0) => { const [q] = spots.holds(i, 0, turn, arm.ready)!; return { i, turn, poses: [q] }; };

describe('a gun', () => {
  it('is square to the sheets at every spot of its side, with its back where they end', () => {
    for (const i of LEFT) {
      const { p, way, side } = on(held(i).poses[0]), spot = weldSpots()[i];
      expect(norm(sub(p, spot.p))).toBeLessThan(1e-3);
      expect(dot(way, spot.n)).toBeLessThan(-0.9999);
      expect(dot(side, spot.free)).toBeGreaterThan(0.99);
    }
  });

  it('may be turned a little about its electrodes', () => {
    const [straight, turned] = [0, 1].map((turn) => on(held(LEFT[20], turn).poses[0]));
    expect(norm(sub(straight.p, turned.p))).toBeLessThan(2e-3);
    expect(Math.acos(dot(straight.side, turned.side))).toBeCloseTo(0.35, 2);
  });

  it('comes out past the edge before it goes away from the sheets', () => {
    for (const i of [LEFT[3], LEFT[14], LEFT[22]]) {
      const { p, n, free } = weldSpots()[i], way = spots.leaves(held(i), 0)!, all = way.out.map((q) => sub(on(q).p, p));
      for (const by of all) if (dot(by, free) < 0.14) expect(Math.abs(dot(by, n))).toBeLessThan(0.02);
      expect(dot(all.at(-1)!, n)).toBeGreaterThan(0.2);
      const end = sub(on((way.further ?? way.out).at(-1)!).p, p);
      expect(dot(end, n)).toBeGreaterThan(dot(all.at(-1)!, n));
    }
  });

  it('goes on to the next spot open, a little off the electrode behind the sheets, and nowhere far', () => {
    const [a, b, far] = [LEFT[4], LEFT[5], LEFT[9]].map((i) => held(i)), way = spots.links(a, b, 0)!, mid = on(way[way.length >> 1]);
    expect([way[0], way.at(-1)]).toEqual([a.poses[0], b.poses[0]]);
    expect(dot(sub(mid.p, weldSpots()[a.i].p), weldSpots()[a.i].n)).toBeCloseTo(-0.015, 2);
    expect(spots.links(a, far, 0)).toBeNull();
    // Nor where the arm can't be in between.
    expect(new Spots(arm, berth, () => false).links(a, b, 0)).toBeNull();
  });

  it('isn’t held where the arm can’t stand', () => {
    const none = new Spots(arm, berth, () => false);
    expect(none.holds(LEFT[0], 0, 0, arm.ready)).toBeNull();
    expect(spots.holds(weldSpots().findIndex((s) => s.id === 'sill-right-6'), 0, 0, arm.ready)).toBeNull();
  });
});
