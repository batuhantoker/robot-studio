import { describe, expect, it } from 'vitest';
import { type Fork, joining, opened, parting, solidsOf } from '@/core/site/belts/parts/fork';
import { largest } from '@/core/site/belts/parts/rails';
import { GAP, type Way } from '@/core/site/belts/parts/ride';
import { into, out, turned } from '@/core/site/frames';
import { type Good, newGood } from '@/core/site/goods';
import type { Solid } from '@/core/site/kind';
import { kindOf } from '@/core/site/kinds';
import { boxOf } from '@/core/site/run/lay';
import { covers, overlap } from '@/core/site/solids';
import type { Pose } from '@/core/site/types';
import { shutAt } from '../../../../support/site/stages/junctions';

const SETS = ['30', '45'].flatMap((angle) => ['left', 'right'].flatMap((side) => [0.2, 0.35, 0.6, 0.8, 1].map((width) => ({ angle, side, width, height: 0.85, speed: 0.3 }))));
const places = ({ length, at }: Way, step = 0.05): Pose[] => Array.from({ length: Math.ceil(length / step) + 1 }, (_, i) => at(Math.min(i * step, length)));
const big = (width: number): Good => { const good = newGood('tote'), [long, wide] = largest(width); return { ...good, size: [long, wide, good.size[2]] }; };
const middle = ({ length }: Fork) => length / 2;

describe.each([['a split', parting], ['a merge', joining]] as const)('the lanes of %s', (_, forked) => {
  it('lie straight and level at both ends, and never bend sharply between them', () => {
    for (const set of SETS) {
      const fork = forked(set), { main, side } = fork.ways, a = (Number(set.angle) * Math.PI) / 180;
      expect([main.at(0).x, main.at(main.length).x]).toEqual([expect.closeTo(-middle(fork), 9), expect.closeTo(middle(fork), 9)]);
      // One end of the side lane is that of the main one, the other lies at the angle.
      const [shared, own] = forked === parting ? [side.at(0), side.at(side.length)] : [side.at(side.length), side.at(0)];
      expect([Math.abs(shared.x), shared.y, shared.yaw]).toEqual([expect.closeTo(middle(fork), 9), expect.closeTo(0, 9), expect.closeTo(0, 9)]);
      expect(Math.abs(own.yaw)).toBeCloseTo(a, 9);
      expect(Math.sign(own.y)).toBe(set.side === 'left' ? 1 : -1);
      for (const way of [main, side]) places(way, 0.01).slice(1).forEach((p, i) => {
        const was = way.at(Math.min(i * 0.01, way.length)), by = Math.hypot(p.x - was.x, p.y - was.y);
        expect(by).toBeLessThan(0.01 + 1e-9);
        expect(Math.abs(turned(p.yaw - was.yaw))).toBeLessThan(0.01 / 0.5 + 1e-9);
      });
      for (const s of [0.05, 0.1]) for (const way of [main, side]) for (const end of [0, way.length]) expect(turned(way.at(Math.abs(end - s)).yaw - way.at(end).yaw)).toBeCloseTo(0, 9);
    }
  });

  it('have a place for the largest good at each end of its own, where it is in nobody’s way', () => {
    for (const set of SETS) {
      const fork = forked(set), good = big(set.width), half = good.size[0] / 2;
      for (const [lane, other] of [[fork.ways.main, fork.ways.side], [fork.ways.side, fork.ways.main]]) {
        const stands = lane.at(forked === parting ? lane.length - half : fork.hold - half);
        for (const p of places(other)) if (overlap(boxOf(good, stands, GAP), boxOf(good, p, GAP)) > 1e-6) throw new Error(`${JSON.stringify(set)}: ${JSON.stringify(stands)} in the way at ${JSON.stringify(p)}`);
      }
    }
  });

  it('have a deck under them all the way, on legs, and an opening round them in every wall', () => {
    const inside = ({ x, y, z }: Pose, { at, size: [l, w, h] }: Solid) => { const p = into(at, { x, y, yaw: 0 }); return Math.abs(p.x) < l / 2 + 1e-6 && Math.abs(p.y) < w / 2 + 1e-6 && z > at.z - 1e-9 && z < at.z + h; };
    for (const set of SETS) {
      const fork = forked(set), solids = solidsOf(fork, set), gaps = opened(fork, set), decks = solids.filter((s) => s.part !== 'leg'), good = big(set.width);
      expect(solids.length - decks.length).toBeGreaterThanOrEqual(3);
      for (const way of Object.values(fork.ways)) for (const p of places(way)) {
        expect(decks.some((d) => covers(d, p.x, p.y, 1e-6))).toBe(true);
        for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const c = { ...out(p, { x: (i * good.size[0]) / 2, y: (j * good.size[1]) / 2, yaw: 0 }), z: p.z + 0.3 };
          // Past its ends the next conveyor has the wall to open.
          if (Object.values(fork.ways).some((w) => into(w.at(0), c).x < 0.01 || into(w.at(w.length), c).x > -0.01)) continue;
          if (!gaps.some((g) => inside(c, g))) throw new Error(`${JSON.stringify(set)}: nothing open at ${JSON.stringify(c)}`);
        }
      }
      for (const { at, size: [l, w, h] } of solids) for (const [i, j] of [[0.5, 0.5], [0.5, -0.5], [-0.5, 0.5], [-0.5, -0.5]]) for (const z of [at.z, at.z + h]) {
        const c = { ...out(at, { x: i * l, y: j * w, yaw: 0 }), z };
        if (!gaps.some((g) => inside(c, g))) throw new Error(`${JSON.stringify(set)}: a corner of it is not in an opening`);
      }
    }
  });

  it('open a wall right through, wherever they lead through that', () => {
    const kind = kindOf(forked === parting ? 'split' : 'merge')!;
    for (const set of SETS) for (const way of Object.values(forked(set).ways)) for (let s = 0; s < way.length; s += 0.08) for (const slant of [-0.3, 0, 0.3]) {
      const at = way.at(s), shut = shutAt(kind, set, { ...at, yaw: at.yaw + slant }, set.width);
      if (shut) throw new Error(`${JSON.stringify(set)}: shut at ${JSON.stringify(shut)}, ${s} along it, slant ${slant}`);
    }
  });
});
