import { describe, expect, it } from 'vitest';
import type { Side } from '@/core/build/checks/types';
import { type Asked, type Stop, pastEdge } from '@/core/build/search/sides';
import { Pointing } from '@/core/build/search/ways';
import { farthest, finish, made, points } from './arm';

const EDGES = { ahead: 0.3, behind: 0.4, left: 0.2, right: 0.25 };

function robot(change?: Parameters<typeof made>[0]) {
  const arm = made(change), at = new Pointing(arm, 0.01), ways = finish(at.ways(0.25, farthest(0.01)));
  const tip = (q: number[]) => points(arm, q)[3];
  const ask = (stops: Asked['stops'], side: Side = 'ahead', most = 0.6) => finish(pastEdge({ at, ways, edges: EDGES, clear: 0.05, stops }, side, most));
  return { ask, at, tip, ways };
}

describe('how far past its own edge a robot gets', () => {
  const { ask, at, tip, ways } = robot();

  it.each([['ahead', 1, 0], ['behind', -1, 0], ['left', 0, 1], ['right', 0, -1]] as const)('gets all there is %s when nothing is in the way', (side, x, y) => {
    const { past, by, q } = ask(() => null, side, 0.5), [px, py] = tip(q!);
    expect([past, by]).toEqual([0.5, null]);
    expect(Math.abs(px * x + py * y - EDGES[side] - 0.5)).toBeLessThan(0.013);
  });

  it('comes inwards until nothing is in the way', () => {
    const { past, q } = ask((p) => (Math.hypot(tip(p)[0], tip(p)[1]) > 0.7 ? 'base' : null));
    expect(past).toBeGreaterThan(0.395);
    expect(past).toBeLessThanOrEqual(0.4);
    expect(tip(q!)[0] - EDGES.ahead).toBeCloseTo(past!, 2);
  });

  it('looks beside what stands straight ahead, as far as the robot is wide', () => {
    const wall = (from: number, to: number) => ask((p) => (tip(p)[1] > from && tip(p)[1] < to ? 'base' : null));
    for (const [from, to, y] of [[-0.26, 0.19, EDGES.left], [-0.24, 0.21, -EDGES.right], [-0.26, 0.12, 0.15]]) {
      const { past, q } = wall(from, to);
      expect(past).toBe(0.6);
      expect(tip(q!)[1]).toBeCloseTo(y, 2);
    }
    expect(wall(-0.26, 0.21)).toEqual({ past: null, by: 'base', q: null });
  });

  it('finds the room there is only for an arm stretched out', () => {
    const straight = (p: number[]) => Math.abs(p[3]) < 0.12, most = farthest(0.01) - EDGES.ahead;
    const { past, q } = ask((p) => (straight(p) ? null : 'base'), 'ahead', most);
    expect(past).toBe(most);
    expect(straight(q!)).toBe(true);
  });

  it('says what keeps it from getting there at all: the base only where nothing else does', () => {
    const always = (by: Stop) => ask(() => by).by;
    expect([always('arm'), always('foot'), always('base')]).toEqual(['arm', 'foot', 'base']);
    expect(ask((p) => (tip(p)[0] > 0.5 ? 'arm' : 'base'))).toEqual({ past: null, by: 'base', q: null });
  });

  it('asks once about what the arm does to itself, and in every direction about the rest', () => {
    const asked = (by: Stop) => {
      let n = 0;
      ask(() => (n++, by), 'left', 0.5);
      return n;
    };
    expect(asked('arm')).toBeLessThanOrEqual(ways.flat().length);
    expect(asked('base')).toBeGreaterThan(3 * asked('arm'));
  });

  it('goes to the stop of its first joint, where it gets no nearer to straight at the side', () => {
    const short = robot({ turn: [-2.5, 2.5], shoulder: [-1.7, 1.6] }), most = 0.95 * Math.cos(Math.PI - 2.5) - EDGES.behind;
    const { past, q } = short.ask(() => null, 'behind', most), [x, y] = short.tip(q!);
    expect(past).toBe(most);
    expect(Math.abs(q![1])).toBeCloseTo(2.5, 5);
    expect([-x - EDGES.behind, Math.abs(y)]).toEqual([expect.closeTo(most, 1), expect.closeTo(0.95 * Math.sin(Math.PI - 2.5), 1)]);
    // Over its back it does point there, so what is beside the robot isn't behind it.
    const over = robot({ turn: [-2.5, 2.5] }), beside = (p: number[]) => Math.abs(over.tip(p)[1]) > 0.3;
    expect(over.ask((p) => (beside(p) ? null : 'base'), 'behind', most).past).toBeNull();
    expect(Math.abs(over.tip(over.ask(() => null, 'behind', most).q!)[1])).toBeLessThan(EDGES.right);
  });

  it('leaves it at what the arm can do where it has no pose to look at', () => {
    const wide = { at, ways, edges: { ...EDGES, ahead: 0.95 }, clear: 0.05, stops: () => 'base' as const };
    expect(finish(pastEdge(wide, 'ahead', 0.06))).toEqual({ past: 0.06, by: null, q: null });
  });
});
