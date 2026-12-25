/** How a tool can hold a good. */
import { describe, expect, it } from 'vitest';
import { type GoodId, newGood } from '@/core/site/goods';
import { holdsFor } from '@/core/site/robots/arm/holds';
import type { Grip } from '@/core/site/robots/arm/types';

const holds = (what: GoodId, grip: Partial<Grip>, steel?: boolean) => holdsFor({ min: 0, max: 0.14, takes: 'sides', ...grip }, newGood(what, 'g'), steel);
const turns = (all: { turn: number }[]) => [...new Set(all.map((h) => Math.round((h.turn * 180) / Math.PI)))].sort((a, b) => a - b);

describe('two jaws', () => {
  it('take a block across or along, upright before leaning over', () => {
    const all = holds('blank', {});
    expect(turns(all)).toEqual([0, 90, 180, 270]);
    expect(all.map((h) => Math.sign(Math.abs(h.lean)))).toEqual([0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1]);
    for (const h of all) expect(h.gap).toBeCloseTo(h.turn % Math.PI < 1e-9 ? 0.12 : 0.05, 6);
    for (const h of all) expect(h.open).toBeGreaterThan(h.gap);
  });

  it('take it only the way that fits between them, and nothing that is too large', () => {
    expect(turns(holds('blank', { max: 0.085 }))).toEqual([90, 270]);
    expect(holds('carton', {})).toEqual([]);
    expect(holds('blank', { min: 0.2, max: 0.3 })).toEqual([]);
  });

  it('are off its middle when one of them stands still', () => {
    const [h] = holds('blank', { still: -0.07 });
    expect(Math.hypot(h.at[0], h.at[1])).toBeCloseTo(0.07 - h.gap / 2, 6);
  });
});

describe('cups', () => {
  const pad: Partial<Grip> = { takes: 'top', cups: [[0.1, 0.06, 0.03], [-0.1, 0.06, 0.03], [0.1, -0.06, 0.03], [-0.1, -0.06, 0.03]] };

  it('take it by its top, in the middle with all that fit on it', () => {
    const [first, ...rest] = holds('carton', pad);
    expect(first.at).toEqual([0, 0, 0.3].map((v) => expect.closeTo(v, 9)));
    expect(rest).toHaveLength(3);
  });

  it('take a small one with some of them, which are off its middle then', () => {
    const [first] = holds('blank', { takes: 'top', cups: [[0.1, 0, 0.02], [-0.1, 0, 0.02]] });
    expect(Math.hypot(first.at[0], first.at[1])).toBeCloseTo(0.1, 6);
    expect(holds('blank', { takes: 'top', cups: [[0, 0, 0.03]] })).toEqual([]);
  });
});

it('a magnet holds steel only', () => {
  const magnet: Partial<Grip> = { takes: 'top', onlySteel: true };
  expect(holds('blank', magnet, true).length).toBeGreaterThan(0);
  expect(holds('blank', magnet)).toEqual([]);
});
