/** How a spray gun is led along the strokes over a car, and how far along one it has come. */
import { describe, expect, it } from 'vitest';
import { matVec } from '@/core/math/linear/mat3';
import { applyTransform, compose, invert } from '@/core/math/linear/transform';
import { type Vec3, add, dot, norm, scale, sub } from '@/core/math/linear/vec';
import { CAR } from '@/core/site/products/car/car';
import { pointsAt } from '@/core/site/robots/arm/aim';
import { Berth } from '@/core/site/robots/line/berth';
import { Strokes } from '@/core/site/robots/line/seams/strokes';
import { finishOf } from '@/core/site/surface/finishes';
import { bigArm } from '../../../../../support/site/car/big';
import { PAINT } from '../../../../../support/site/holder';

const { strokes } = CAR;
const arm = bigArm({ x: 0.8, y: 2.5, yaw: -Math.PI / 2 }, 0.8, PAINT), berth = new Berth(arm, { x: 0, y: 0, yaw: 0 }, [0], CAR), finish = finishOf(PAINT), led = new Strokes(arm, berth, finish, () => true);
const back = compose(invert(berth.units[0]), arm.base), FRONT = strokes().flatMap((s, i) => (s.seam === 'front-left' ? [i] : []));

/** Where the gun points on the car, and which way. */
function on(q: readonly number[]): { p: Vec3; way: Vec3 } {
  const { p, way } = pointsAt(arm, q);
  return { p: applyTransform(back, add(p, scale(way, finish.off))), way: matVec(back.R, way) };
}
/** How far a place is from a stroke. */
const away = (p: Vec3, i: number): number => Math.min(...strokes()[i].way.slice(1).map(({ p: b }, k) => {
  const { p: a } = strokes()[i].way[k], by = sub(b, a), u = Math.min(1, Math.max(0, dot(sub(p, a), by) / dot(by, by)));
  return norm(sub(add(a, scale(by, u)), p));
}));
const held = (i: number, turn = 0) => ({ i, turn, poses: led.holds(i, 0, turn, arm.ready)! });
const DOOR = FRONT[3];

describe('a spray gun', () => {
  it('goes along a stroke from its one end to the other, square to the sheets and as far off as it should be', () => {
    const { poses } = held(DOOR), { way } = strokes()[DOOR];
    expect(norm(sub(on(poses[0]).p, way[0].p))).toBeLessThan(1e-3);
    expect(norm(sub(on(poses.at(-1)!).p, way.at(-1)!.p))).toBeLessThan(1e-3);
    for (const [k, q] of poses.entries()) {
      expect(away(on(q).p, DOOR)).toBeLessThan(1e-3);
      if (k) expect(Math.max(...q.map((v, j) => Math.abs(v - poses[k - 1][j])))).toBeLessThan(0.3);
    }
    expect(dot(on(poses[0]).way, way[0].n)).toBeLessThan(-0.999);
  });

  it('may lean towards the shoulder of the arm or away from it, and still points at the same place', () => {
    const { p: middle, n } = strokes()[DOOR].way[0], shoulder: Vec3 = [0.8, 2.5, 1.47 - 0.6], aside = sub(shoulder, middle), leans = [1, 2].map((turn) => on(held(DOOR, turn).poses[0]));
    for (const { p, way } of leans) {
      expect(norm(sub(p, middle))).toBeLessThan(1e-3);
      expect(Math.acos(-dot(way, n))).toBeCloseTo(0.25, 2);
    }
    // Its back is where its way comes from.
    expect(dot(leans[0].way, aside)).toBeLessThan(dot(leans[1].way, aside));
  });

  it('knows how much of the stroke is done', () => {
    const { poses } = held(DOOR), so = poses.map((q) => led.share(DOOR, 0, q));
    expect([so[0], so.at(-1)]).toEqual([expect.closeTo(0, 3), expect.closeTo(1, 3)]);
    for (let k = 1; k < so.length; k++) expect(so[k]).toBeGreaterThan(so[k - 1]);
  });

  it('goes straight over to a stroke that begins beside where the last one ended, and backs off for one further away', () => {
    const [a, b] = [held(FRONT[2]), held(FRONT[3])], far = held(FRONT[9]), way = led.links(a, { ...b, poses: led.holds(FRONT[3], 0, 0, a.poses.at(-1)!)! }, 0)!;
    expect(way[0]).toBe(a.poses.at(-1));
    for (const q of way) expect(Math.abs(norm(sub(on(q).p, strokes()[FRONT[3]].way[0].p)))).toBeLessThan(0.3);
    expect(led.links(a, far, 0)).toBeNull();
    const { out, further } = led.leaves(a, 0, true)!, { p, n } = strokes()[FRONT[2]].way.at(-1)!;
    expect(out[0]).toBe(a.poses.at(-1));
    expect(dot(sub(on(out.at(-1)!).p, p), n)).toBeCloseTo(0.3, 2);
    expect(dot(sub(on(further!.at(-1)!).p, p), n)).toBeGreaterThan(0.4);
  });

  it('isn’t held where the arm can’t stand all along', () => {
    let n = 0;
    const some = new Strokes(arm, berth, finish, () => n++ < 5);
    expect(some.holds(DOOR, 0, 0, arm.ready)).toBeNull();
    expect(led.holds(FRONT.length * 2, 0, 0, arm.ready)).toBeNull();
  });
});
