/** Where a product that is written down is welded, painted and glued. */
import { describe, expect, it } from 'vitest';
import { type Vec3, dot, norm, sub } from '@/core/math/linear/vec';
import { BEAD } from '@/core/site/products/bead';
import { beadOf } from '@/core/site/products/made/bead';
import { boxed } from '@/core/site/products/made/body';
import type { PartData, ProductData, Side } from '@/core/site/products/made/data';
import { made } from '@/core/site/products/made/make';
import { strokesOf } from '@/core/site/products/made/strokes';

const wall: PartData = { size: [1, 0.004, 0.8], at: [0, 0.3, 0], mass: 8 };
const chest = (more: Partial<ProductData> = {}): ProductData => ({ name: 'Chest', parts: { body: { size: [1, 0.6, 0.8], at: [0, 0, 0], mass: 20 }, wall }, welds: [{ part: 'wall', to: 'body', edges: ['front', 'back', 'left'] }], ...more });
const spots = made('chest', chest()).spots();

describe('its spots', () => {
  it('are in rows close to the edges, no further apart than is said, and joined to the part behind', () => {
    const rows = (all: typeof spots) => [...new Set(all.map((s) => s.id.replace(/-\d+$/, '')))];
    // An edge that lies along the way out of the part has no row.
    expect(rows(spots)).toEqual(['wall-front', 'wall-back']);
    for (const { p, n, free, joins } of spots) {
      expect([joins, n, Math.abs(free[0]), +(0.5 - Math.abs(p[0])).toFixed(6), +p[1].toFixed(6)]).toEqual([['wall', 'body'], [0, 1, 0], 1, 0.0125, 0.302]);
      expect(Math.sign(p[0])).toBe(free[0]);
    }
    const front = spots.filter((s) => s.id.startsWith('wall-front')).map((s) => s.p[2]), back = spots.filter((s) => s.id.startsWith('wall-back')).map((s) => s.p[2]);
    expect([front.length, front[0], front.at(-1)].map((v) => +v!.toFixed(6))).toEqual([6, 0.05, 0.75]);
    // Up on one edge and down on the other.
    expect(back).toEqual([...front].reverse());
    expect(made('x', chest({ welds: [{ part: 'wall', to: 'body', edges: ['top'], every: 0.4 }] })).spots().map((s) => s.p.map((v) => +v.toFixed(4)))).toEqual([[-0.45, 0.302, 0.7875], [-0.15, 0.302, 0.7875], [0.15, 0.302, 0.7875], [0.45, 0.302, 0.7875]]);
  });
});

/** How far a place is from the nearest stroke on its own side. */
const off = (strokes: ReturnType<typeof strokesOf>, p: Vec3, n: Vec3) => Math.min(...strokes.flatMap(({ way }) => way.slice(1).flatMap((b, i) => {
  const a = way[i], ab = sub(b.p, a.p), t = Math.min(1, Math.max(0, dot(sub(p, a.p), ab) / dot(ab, ab)));
  return dot(a.n, n) > 0.9 ? [norm(sub(p, [0, 1, 2].map((k) => a.p[k] + t * ab[k]) as Vec3))] : [];
})));

describe('its strokes', () => {
  it('go over all of its sides and its top, and never far past an edge', () => {
    for (const [l, w, h] of [[1, 0.6, 0.8], [0.8, 0.6, 2], [3.6, 1.6, 0.4]] as Vec3[]) {
      const all = strokesOf([boxed([0, 0, 0], [l, w, h])]), at = [0.02, 0.25, 0.5, 0.75, 0.98];
      const faces: [Vec3, (u: number, v: number) => Vec3][] = [[[1, 0, 0], (u, v) => [l / 2, (u - 0.5) * w, v * h]], [[-1, 0, 0], (u, v) => [-l / 2, (u - 0.5) * w, v * h]], [[0, 1, 0], (u, v) => [(u - 0.5) * l, w / 2, v * h]], [[0, -1, 0], (u, v) => [(u - 0.5) * l, -w / 2, v * h]], [[0, 0, 1], (u, v) => [(u - 0.5) * l, (v - 0.5) * w, h]]];
      for (const [n, on] of faces) for (const u of at) for (const v of at) expect(off(all, on(u, v), n), `${[l, w, h]} ${n} ${u} ${v}`).toBeLessThan(0.115);
      for (const { p } of all.flatMap((s) => s.way)) expect(Math.abs(p[0]) <= l / 2 + 1e-9 && Math.abs(p[1]) <= w / 2 + 1e-9 && p[2] <= h + 1e-9).toBe(true);
    }
  });

  it('are done by halves where it is long, each to and fro, and on the right the other way round', () => {
    const seams = (l: number) => [...new Set(strokesOf([boxed([0, 0, 0], [l, 1, 1])]).map((s) => s.seam))];
    expect([seams(2), seams(3)]).toEqual([['side-left', 'side-right'], ['front-left', 'back-left', 'front-right', 'back-right']]);
    const all = strokesOf([boxed([0, 0, 0], [2, 1, 1])]), left = all.filter((s) => s.seam === 'side-left'), right = all.filter((s) => s.seam === 'side-right');
    const said = (s: (typeof all)[number], y: 1 | -1) => s.way.map(({ p }) => [p[0], y * p[1], p[2]].map((v) => +v.toFixed(6) + 0));
    expect(right.map((s) => said(s, -1))).toEqual(left.map((s) => said(s, 1).reverse()).reverse());
    const flank = left.filter((s) => s.way[0].n[1] === 1);
    for (let i = 1; i < flank.length; i++) expect(Math.sign(flank[i].way[1].p[0] - flank[i].way[0].p[0])).toBe(-Math.sign(flank[i - 1].way[1].p[0] - flank[i - 1].way[0].p[0]));
    expect(left.every((s) => Math.abs(s.long - s.way.slice(1).reduce((sum, { p }, i) => sum + norm(sub(p, s.way[i].p)), 0)) < 1e-9)).toBe(true);
  });

  it('follow what is round, and are only there for what is painted', () => {
    const tank = strokesOf([{ lo: [-1, -0.4, 0], hi: [1, 0.4, 0.8], round: 0 }]).filter((s) => s.way[0].n[1] > 0.1);
    expect(tank.length).toBeGreaterThan(2);
    for (const { p, n } of tank.flatMap((s) => s.way)) expect([n[0], n[1], n[2]].map((v) => +v.toFixed(3) + 0)).toEqual([0, p[1] / 0.4, (p[2] - 0.4) / 0.4].map((v) => +v.toFixed(3) + 0));
    expect([made('x', chest({ steps: ['body', 'wall', 'checked'] })).strokes().length, strokesOf([]).length]).toEqual([0, 0]);
    const late = made('x', chest({ steps: ['body', 'primed', 'painted', 'wall'], parts: { body: chest().parts.body, wall: { ...wall, at: [0, 0.5, 0] } } }));
    expect(Math.max(...late.strokes().flatMap((s) => s.way.map(({ p }) => p[1])))).toBeCloseTo(0.3, 9);
  });
});

describe('its glue', () => {
  it('goes once round on the inner face, close to the edge, from the middle of the lower one on', () => {
    for (const [size, side, first] of [[[1, 0.01, 0.8], 'left', [0, 0]], [[0.01, 0.6, 0.8], 'back', [0, 0]], [[1, 0.6, 0.01], 'top', [-0.5, 0]]] as [Vec3, Side, number[]][]) {
      const dabs = beadOf({ size, at: [0, 0, 0], mass: 1 }, side), k = size.indexOf(0.01), others = [0, 1, 2].filter((i) => i !== k), ways = dabs.map((d, i) => sub(dabs[(i + 1) % dabs.length].p, d.p)), far = ways.map(norm);
      expect(Math.max(...far) - Math.min(...far), side).toBeLessThan(0.003);
      expect(far.reduce((a, b) => a + b, 0)).toBeGreaterThan(1.8 * (size[others[0]] + size[others[1]]) - 0.2);
      for (const [i, { p, n, way }] of dabs.entries()) {
        const edge = Math.min(...others.map((j) => (j === 2 ? Math.min(p[2], size[2] - p[2]) : size[j] / 2 - Math.abs(p[j]))));
        expect(edge, `${side} ${i}`).toBeGreaterThan(BEAD.in - 1e-9);
        expect(edge).toBeLessThan(BEAD.in + 0.016);
        expect([+norm(way).toFixed(6), dot(way, ways[i]) > 0.95 * far[i], n[k]]).toEqual([1, true, side === 'left' || side === 'top' ? -1 : 1]);
      }
      const [{ p }] = dabs;
      expect(k === 2 ? [+p[0].toFixed(3), +p[1].toFixed(3) + 0] : [+p[others[0]].toFixed(3) + 0, +p[2].toFixed(3)]).toEqual(k === 2 ? [first[0] + BEAD.in, 0] : [0, BEAD.in]);
    }
    expect(made('x', chest()).bead('wall')).toEqual([]);
  });
});
