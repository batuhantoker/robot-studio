import { describe, expect, it } from 'vitest';
import { GOODS } from '@/core/site/loose/ready';
import { DRILL, SHAFT, TOOLS, radiusAt, turning } from '@/core/site/machines/lathe/turning';

const REST = { off: 0.361, high: 0.346 }, lines = turning(REST), [thick, , long] = GOODS.bar.size;

describe('the way the lathe makes its part', () => {
  it('starts with the first tool and ends with it, the turret at rest', () => {
    const last = lines.at(-1)!;
    expect([last.to, last.tool, lines[0].tool]).toEqual([[REST.off, 0, REST.high], 0, 0]);
  });

  it('makes a part that a bar is large enough for', () => {
    expect([SHAFT.raw * 2, SHAFT.high]).toEqual([thick, long]);
    for (let z: number = SHAFT.foot + 0.0001; z < SHAFT.top; z += 0.0005) {
      expect(radiusAt(z)).toBeLessThan(SHAFT.raw);
      expect(radiusAt(z)).toBeGreaterThan(SHAFT.bore.r + 0.004);
    }
    // It gets no thinner towards the jaws.
    const radii = SHAFT.contour.map(([, r]) => r), heights = SHAFT.contour.map(([h]) => h);
    expect([radii, heights]).toEqual([[...radii].sort((a, b) => a - b), [...heights].sort((a, b) => b - a)]);
    expect([SHAFT.groove.from > SHAFT.foot, SHAFT.groove.to < 0.0612, SHAFT.groove.r < radiusAt(0.052)]).toEqual([true, true, true]);
  });

  it('changes tools only with the turret well away from the bar, one after the other', () => {
    const changes = lines.filter((l) => l.how === 'change');
    expect(changes.map((l) => l.tool)).toEqual([1, 2, 3, 0]);
    // As it turns, the longest tool sweeps this far ahead of the face, and the others as far out.
    const ahead = Math.max(...TOOLS.map((t) => t.ahead));
    for (const { to } of changes) expect([to[2] - ahead > SHAFT.high, to[0] > Math.max(...TOOLS.map((t) => t.out)) + SHAFT.raw]).toEqual([true, true]);
  });

  it('leaves a little for the finishing tool, and never cuts into the finished part', () => {
    for (const { how, tool, to } of lines) {
      if (how !== 'cut' || tool === DRILL) continue;
      const r = to[0] - TOOLS[tool].out, z = to[2] - TOOLS[tool].ahead;
      if (tool === 0 && z < SHAFT.top) expect(r).toBeGreaterThan(radiusAt(z));
      if (tool === 2 && z > SHAFT.foot) expect(r).toBeGreaterThanOrEqual(radiusAt(z) - 0.0024);
      if (tool === 3) expect([r >= SHAFT.groove.r - 1e-9, z >= SHAFT.groove.from - 1e-9, z + TOOLS[3].wide <= SHAFT.groove.to + 1e-9]).toEqual([true, true, true]);
    }
  });

  it('drills in steps, and takes the drill out of the bore before anything else', () => {
    const drilled = lines.filter((l) => l.tool === DRILL && l.how === 'cut').map((l) => l.to[2] - TOOLS[DRILL].ahead);
    expect(drilled).toEqual([...drilled].sort((a, b) => b - a));
    expect(drilled.at(-1)).toBeCloseTo(SHAFT.bore.floor, 9);
    for (const { to, tool, how } of lines) if (tool === DRILL && to[2] - TOOLS[DRILL].ahead < SHAFT.high) expect([how !== 'change', to[0]]).toEqual([true, TOOLS[DRILL].out]);
  });
});
