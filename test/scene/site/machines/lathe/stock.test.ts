import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Made } from '@/core/site/kind';
import { made } from '@/core/site/kinds';
import { onward, reached } from '@/core/site/machines/cnc/program';
import { type LatheSet, lathe, programOf } from '@/core/site/machines/lathe';
import { DRILL, SHAFT, TOOLS, radiusAt } from '@/core/site/machines/lathe/turning';
import { leftAt, stock } from '@/scene/site/machines/lathe/stock';

const program = programOf(made(lathe, { set: {} }) as Made<LatheSet>), { lines } = program, { raw, high, top, foot, groove, bore } = SHAFT;
/** How thick what is left is at a height. */
const thick = (line: number, z: number) => leftAt(program, line).rings.find((o) => o.from <= z && z < o.to)?.r ?? 0;
const heights = Array.from({ length: 145 }, (_, i) => foot + 0.0002 + i * 0.0004);

describe('what is left of a bar', () => {
  it('is all there before the first cut, and nowhere over the finished part after the last', () => {
    expect(leftAt(program, 0)).toEqual({ rings: [{ from: foot, to: high, r: raw }], floor: high });
    for (const z of heights) expect(thick(lines.length, z)).toBeLessThan(z > groove.from && z < groove.to ? groove.r : z > top ? 1e-6 : radiusAt(z));
    expect(leftAt(program, lines.length).floor).toBeCloseTo(bore.floor, 9);
  });

  it('only ever gets thinner', () => {
    let last: number[] = heights.map(() => raw);
    for (let line = 0; line <= lines.length; line += 0.13) {
      const now = heights.map((z) => thick(line, z));
      now.forEach((r, i) => expect(r).toBeLessThanOrEqual(last[i] + 1e-9));
      last = now;
    }
  });

  it('is never met by a tool that only moves across, and never stands over one that cuts', () => {
    const wrong = new Set<string>();
    for (let line = 0; line < lines.length; line = onward(program, line, 0.01)) {
      const { at, line: now } = reached(program, line), { out, ahead } = TOOLS[now.tool], r = at[0] - out, z = at[2] - ahead;
      if (now.tool === DRILL || now.how === 'change') continue;
      if (now.how === 'over' && thick(line, z) > r + 0.0005) wrong.add(`over ${Math.floor(line)}`);
      if (now.how === 'cut' && now.tool === 0 && z < top - 0.001 && thick(line, z + 0.0005) > r + 0.0001) wrong.add(`cut ${Math.floor(line)}`);
    }
    expect([...wrong]).toEqual([]);
  });

  it('is drawn with no more rings than there is room for, the same at a moment however it was come to', () => {
    const [steps, once] = [stock(program), stock(program)], place = ({ geometry }: THREE.Mesh) => [...geometry.attributes.position.array, ...geometry.attributes.normal.array, ...geometry.attributes.color.array];
    for (let line = 0; line <= lines.length; line += 0.21) {
      expect(leftAt(program, line).rings.length).toBeLessThanOrEqual(18);
      steps.cut(line);
    }
    steps.cut(41.3);
    once.cut(41.3);
    expect(place(steps.mesh)).toEqual(place(once.mesh));
  });

  it('is as large as the bar', () => {
    const { mesh, cut } = stock(program);
    cut(0);
    mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox!;
    [max.x - min.x, max.y - min.y, max.z, min.z].forEach((v, i) => expect(v).toBeCloseTo([2 * raw, 2 * raw, high, foot][i], 4));
  });
});
