import { describe, expect, it } from 'vitest';
import type { Made } from '@/core/site/kind';
import { made } from '@/core/site/kinds';
import { GOODS } from '@/core/site/loose/ready';
import { onward, reached } from '@/core/site/machines/cnc/program';
import { type MillSet, mill, programOf } from '@/core/site/machines/mill';
import { PART, TOOLS } from '@/core/site/machines/mill/milling';
import { finished, stock } from '@/scene/site/machines/mill/stock';

const program = programOf(made(mill, { set: {} }) as Made<MillSet>), { lines } = program, [L, W, H] = GOODS.blank.size;
/** Points of the block, 2 mm apart. */
const steps = (size: number) => Array.from({ length: Math.round(size / 0.002) - 1 }, (_, i) => (i + 1) * 0.002 - size / 2);
const points = steps(W).flatMap((x) => steps(L).map((y) => [x, y] as const));
/** Near a wall the skin hides inside it. */
const nearWall = (x: number, y: number) => [[0.0025, 0], [-0.0025, 0], [0, 0.0025], [0, -0.0025], [0.0018, 0.0018], [-0.0018, 0.0018], [0.0018, -0.0018], [-0.0018, -0.0018]].some(([a, b]) => finished(x + a, y + b) !== finished(x, y));

describe('what is left of a block', () => {
  it('is all there before the first cut, and the finished part after the last', () => {
    const left = stock(program);
    left.cut(0);
    for (const [x, y] of points) expect(left.height(x, y)).toBeCloseTo(H, 6);
    left.cut(lines.length);
    const wrong = points.filter(([x, y]) => !nearWall(x, y) && Math.abs(left.height(x, y) - finished(x, y)) > 0.0008);
    expect(wrong).toEqual([]);
    // Nowhere does it stand over the part that is drawn under it, but for the hair that shows its top as cut.
    expect(points.filter(([x, y]) => left.height(x, y) > finished(x, y) + 0.0001 && !nearWall(x, y))).toEqual([]);
  });

  it('is never met by a tool that only moves across', () => {
    const left = stock(program), wrong = new Set<number>();
    for (let line = 0; line < lines.length; line = onward(program, line, 0.02)) {
      left.cut(line);
      const { at: [x, y, nose], line: now } = reached(program, line), { r, long } = TOOLS[now.tool];
      if (now.how === 'cut') continue;
      for (const [px, py] of points) if (Math.hypot(px - x, py - y) < r - 0.002 && left.height(px, py) > nose - long + 0.0007) wrong.add(Math.floor(line));
    }
    expect([...wrong]).toEqual([]);
  });

  it('is the same at a moment, however it was come to', () => {
    const [often, once] = [stock(program), stock(program)];
    for (let line = 0; line < 100.3; line += 0.23) often.cut(line);
    often.cut(100.3);
    once.cut(150);
    once.cut(100.3);
    for (const [x, y] of points) expect(Math.abs(often.height(x, y) - once.height(x, y))).toBeLessThan(0.0012);
  });

  it('is as large as the block', () => {
    const { mesh, cut } = stock(program);
    cut(0);
    mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox!;
    [max.x - min.x, max.y - min.y, max.z].forEach((v, i) => expect(v).toBeCloseTo([W, L, H][i], 3));
    expect(min.z).toBeLessThan(PART.ledge);
  });
});
