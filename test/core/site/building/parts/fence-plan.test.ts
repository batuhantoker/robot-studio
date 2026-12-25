import { describe, expect, it } from 'vitest';
import { rng } from '@/core/math/random/rng';
import { leafOf } from '@/core/site/building/parts/fence-door';
import { type FencePlan, filled, planFence } from '@/core/site/building/parts/fence-plan';
import { corners } from '@/core/site/building/parts/sides';
import { upon } from '@/core/site/frames';
import type { Solid } from '@/core/site/kind';
import { covers, overlap } from '@/core/site/solids';
import type { Path } from '@/core/site/types';

const DOORS = ['none', 'start', 'middle', 'end'], CELL: Path = [[-2, -1.5], [2, -1.5], [2, 1.5], [-2, 1.5], [-2, -1.5]];
/** What a belt opens, its way and the goods on it; and higher, a way for people or a gate. */
const belt = (x: number, y: number, yaw = 0, long = 2.4, wide = 0.6, tall = 1.25): Solid => ({ part: 'gap', shape: 'box', at: upon(0, x, y, yaw), size: [long, wide + 0.18, tall] });
const plan = (path: Path, gaps: Solid[] = [], door = 'middle', height = '2.3') => planFence({ set: { height, door }, path, gaps });

/** Everything that is in the way of something else. */
function clashes({ posts, panels, walls, door }: FencePlan, gaps: Solid[]): string[] {
  const all: string[] = [], leaves = door ? Array.from({ length: 11 }, (_, i) => leafOf(door, i / 10)) : [];
  walls.forEach((a, i) => {
    for (const b of [...walls.slice(0, i), ...leaves]) if (overlap(a, b) > 1e-5) all.push(`${a.part} in ${b.part} by ${overlap(a, b)}`);
  });
  for (const g of gaps) for (const s of [...walls, ...leaves]) if (overlap(s, g) > 0.0015) all.push(`${s.part} in a gap by ${overlap(s, g)}`);
  posts.forEach(({ at: a }, i) => posts.slice(0, i).some(({ at: b }) => Math.hypot(a.x - b.x, a.y - b.y) < 0.0499) && all.push(`two posts at ${a.x}, ${a.y}`));
  for (const { length } of panels) if (length < 0.08 || length > 2.5) all.push(`a panel ${length} wide`);
  return all;
}

/** Where someone gets through beside what is open: nothing stands there for at least `wide`. */
function holes({ walls, door }: FencePlan, path: Path, gaps: Solid[], wide: number): string[] {
  const all: string[] = [], points = corners(path), there = [...walls, ...(door ? [leafOf(door, 0)] : []), ...gaps].filter((s) => s.at.z < 0.2);
  points.slice(1).forEach(([x1, y1], i) => {
    const [x0, y0] = points[i], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.05);
    for (let k = 0, open = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n;
      open = there.some((s) => covers(s, x, y, 0.05)) ? 0 : open + 1;
      if (open * 0.05 > wide) all.push(`a hole at ${x}, ${y}`);
    }
  });
  return all;
}

describe('panels between two posts', () => {
  it('are a metre wide, the last one cut to fit, and none narrower than there are', () => {
    for (let long = 0.27; long < 9; long += 0.0137) {
      const spans = filled([1, 1 + long]), wide = spans.map(([a, b]) => b - a - 0.02);
      expect([spans[0][0], spans.at(-1)![1]]).toEqual([1, 1 + long]);
      wide.slice(0, -1).forEach((w) => expect(w).toBeCloseTo(1, 9));
      expect(wide.at(-1)).toBeGreaterThan(0.2499);
      expect(wide.at(-1)).toBeLessThan(1.33);
      spans.slice(1).forEach(([a], i) => expect(a - spans[i][1]).toBeCloseTo(0.05, 9));
    }
  });
});

describe('a fence', () => {
  it.each<[string, Path, Solid[]]>([
    ['one side', [[-3, 0], [3, 0]], [belt(-1, 0, Math.PI / 2)]],
    ['a cell with belts through it, one slanted', CELL, [belt(2, 0), belt(-2, 0.4, 0.4)]],
    ['a way for people and a gate in one side', [[-4, 0], [4, 0]], [belt(-2, 0, Math.PI / 2, 0.2, 1.5, 2.3), belt(2.4, 0, Math.PI / 2, 0.4, 1.8, 4)]],
    ['a belt through a corner', CELL, [belt(2, -1.5, 0.5)]],
    ['a belt along a side', CELL, [belt(0, 1.5, 0, 2)]],
    ['two belts side by side', CELL, [belt(0.8, 1.5, Math.PI / 2, 2, 0.4), belt(1.5, 1.5, Math.PI / 2, 2, 0.4)]],
    ['belts that leave nothing of a side', CELL, [belt(2, 0, Math.PI / 2, 3.2)]],
    ['a sharp corner', [[-2, -1], [2, -1], [-2, -0.6], [2, 1.4]], [belt(0, -1, Math.PI / 2)]],
    ['corners closer than a panel', [[-2, -1], [-0.2, -1], [0, -0.8], [0, -0.6], [0.2, -0.4], [2, -0.4]], [belt(1.5, -0.4, Math.PI / 2)]],
    ['sides that cross', [[-2, -1.5], [2, 1.5], [2, -1.5], [-2, 1.5]], [belt(0, 0)]],
    ['back on itself', [[-2, 0], [2, 0], [-1, 0], [-1, 1.5]], []],
    ['twelve corners', Array.from({ length: 12 }, (_, i) => [2.8 * Math.cos((i * Math.PI) / 6), 2.8 * Math.sin((i * Math.PI) / 6)] as const), [belt(-2.8, 0)]],
    ['too small for anything', [[0, 0], [0.05, 0]], []],
  ])('stands well with a door at any place: %s', (_, path, gaps) => {
    for (const door of DOORS) for (const height of ['1.4', '2.3']) {
      const p = plan(path, gaps, door, height);
      expect([door, clashes(p, gaps), holes(p, path, gaps, 0.2)]).toEqual([door, [], []]);
    }
  });

  it('stands well whatever its corners and what goes through it', () => {
    const r = rng(5), belts = (path: Path) => Array.from({ length: Math.floor(r() * 4) }, () => {
      const i = Math.floor(r() * (path.length - 1)), t = r(), [a, b] = [path[i], path[i + 1]];
      return belt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, r() * 6.3, 0.5 + 3 * r(), 0.2 + 0.8 * r(), [1.25, 2.3, 4][Math.floor(r() * 3)]);
    });
    for (let k = 0; k < 300; k++) {
      const far = [0.3, 1.5, 4, 10][k % 4], path = Array.from({ length: 2 + Math.floor(r() * 11) }, () => [(r() - 0.5) * 2 * far, (r() - 0.5) * 2 * far] as const);
      if (r() < 0.3) path.push(path[0]);
      const gaps = belts(path), door = DOORS[Math.floor(r() * 4)];
      expect([JSON.stringify([door, path, gaps]), clashes(plan(path, gaps, door), gaps), holes(plan(path, gaps, 'none'), path, gaps, 0.4)]).toEqual([expect.anything(), [], []]);
    }
  });

  it('has mesh over what goes through, from post to post, and none where that is too high or at a corner', () => {
    const over = (height: string, ...gaps: Solid[]) => plan(CELL, gaps, 'none', height).panels.filter((p) => p.low > 0.5);
    expect(over('2.3', belt(2, 0))).toEqual([{ at: { x: 2, y: 0, yaw: expect.closeTo(Math.PI / 2, 9) }, length: expect.closeTo(0.78, 9), low: 1.25, high: 2.3 }]);
    expect(over('1.4', belt(2, 0))).toEqual([]);
    expect(over('2.3', belt(2, -1.5, 0.5))).toEqual([]);
  });
});
