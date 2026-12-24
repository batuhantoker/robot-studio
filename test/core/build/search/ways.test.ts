import { describe, expect, it } from 'vitest';
import { Pointing } from '@/core/build/search/ways';
import { farthest, finish, made, points } from './arm';

const arm = made();

describe('the ways an arm can point straight down', () => {
  it('bends its elbow up and down, forwards and over its back', () => {
    const at = new Pointing(arm, 0), ways = finish(at.ways(0.3, 0.8));
    const bends = ways.map((spots) => {
      const { q } = spots.find((s) => Math.abs(s.out - 0.6) < 0.011)!, [shoulder, elbow] = points(arm, q);
      return `${elbow[2] > shoulder[2] ? 'up' : 'down'} ${Math.abs(q[1]) < 1.6 ? 'ahead' : 'over'}`;
    });
    expect([...bends].sort()).toEqual(['down ahead', 'down over', 'up ahead', 'up over']);
  });

  it('goes as far as the arm does, with the tool upright at the height all the way', () => {
    const at = new Pointing(arm, 0.05), ways = finish(at.ways(0.3, 1.2));
    expect(Math.max(...ways.map((w) => w.at(-1)!.out))).toBeGreaterThan(farthest(0.05) - 0.005);
    for (const spots of ways) {
      expect(spots[0].out).toBeCloseTo(0.3, 6);
      spots.forEach((s, i) => i && expect(s.out - spots[i - 1].out).toBeLessThan(0.0201));
      for (const { out, q } of spots) {
        const [, , wrist, tip] = points(arm, q);
        expect(Math.hypot(tip[0] - out, tip[1], tip[2] - 0.05)).toBeLessThan(1e-3);
        expect(Math.hypot(wrist[0] - tip[0], wrist[1] - tip[1])).toBeLessThan(0.1 * Math.sin((3 * Math.PI) / 180));
        expect(q[0]).toBe(0.7);
      }
    }
  });

  it('finds none where there is none', () => {
    expect(finish(new Pointing(arm, 1.4).ways(0.3, 0.8))).toEqual([]);
    expect(new Pointing(arm, 0).at(1.05, arm.home)).toBeNull();
  });
});

describe('turning a pose with the first joint', () => {
  const facing = (up: number, turn?: [number, number]) => {
    const a = made({ up, turn }), at = new Pointing(a, 0);
    return { a, at, q: at.at(0.6, a.home)!.q };
  };

  it.each([1, -1])('points it any other way, its joint turning %i times to the left', (up) => {
    const { a, at, q } = facing(up);
    for (const way of [1, -2.5, Math.PI]) {
      const [x, y] = points(a, at.turned(q, way)!)[3];
      expect([x, y]).toEqual([0.6 * Math.cos(way), 0.6 * Math.sin(way)].map((v) => expect.closeTo(v, 3)));
    }
  });

  it('goes round the other way where a stop is nearer, and not past both', () => {
    const { at, q } = facing(1, [-0.5, 5]);
    expect(at.turned(q, -2)![1]).toBeCloseTo(2 * Math.PI - 2, 3);
    expect(at.turned(q, -1)).toBeNull();
    expect(at.nearest(q, -2)).toBe(-2);
    expect(at.nearest(q, -0.7)).toBeCloseTo(-0.5, 3);
    expect(at.nearest(q, -1.2)).toBeCloseTo(5 - 2 * Math.PI, 3);
    expect(at.turned(q, at.nearest(q, -0.7))).not.toBeNull();
  });
});
