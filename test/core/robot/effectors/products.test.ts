/** The makers' figures behind the tools, and how they follow the size a tool is drawn at. */
import { describe, expect, it } from 'vitest';
import { EFFECTOR_LIST } from '@/core/robot/effectors/kinds';
import { sizeOn, toolProduct, toolRating } from '@/core/robot/effectors/products';

const products = EFFECTOR_LIST.flatMap(({ kind, grips }) => {
  const p = toolProduct(kind);
  return p ? [{ kind, grips, p }] : [];
});

describe('the products the tools are drawn after', () => {
  it('are known for all that grip, each with what it holds and what it takes', () => {
    for (const { kind, grips } of EFFECTOR_LIST) if (grips) expect(toolProduct(kind), kind).toBeTruthy();
    for (const { kind, p } of products.filter((e) => e.grips)) {
      expect(p.hold, kind).toBeGreaterThan(0);
      // Between jaws or by its top, never both.
      expect(!p.width, kind).toBe(!!p.top);
    }
  });

  it('name the page each figure comes from, and say so where one is missing', () => {
    for (const { kind, p } of products) {
      for (const url of [p.source, ...(p.also ?? [])]) expect(url, kind).toMatch(/^https:\/\/\S+$/);
      if (p.mass === null) expect(p.note, kind).toMatch(/weighs/);
    }
  });

  it('are rated as the maker says at their own size', () => {
    for (const { kind, p } of products) expect(toolRating(kind, p.size), kind).toEqual({ mass: p.mass, hold: p.hold, width: p.width, top: p.top });
  });
});

it('go by the flange if they grip, and are as large as the product if they work on parts, but for arms without room for that', () => {
  const [small, wide] = [{ size: 0.02 }, { size: 0.12 }], own = toolProduct('sander')!.size;
  expect([small, wide].map((arm) => ['parallel', 'sander', 'spindle'].map((kind) => sizeOn(kind as 'sander', arm)))).toEqual([[0.02, own, 0.02], [0.12, own, 0.12]]);
  expect([small, wide].map((arm) => sizeOn('sander', { ...arm, tight: true }))).toEqual([0.02, own]);
});

it('are as large as the product on every arm too if they grip one part only', () => {
  const own = toolProduct('wheel_gripper')!.size;
  expect([0.02, 0.12, 0.2].map((size) => sizeOn('wheel_gripper', { size }))).toEqual([own, own, own]);
});

describe('a tool drawn twice as large', () => {
  it('opens twice as wide, holds four times as much and weighs eight times as much', () => {
    const p = toolProduct('carton_clamp')!, big = toolRating('carton_clamp', 2 * p.size)!;
    expect(big.width![1]).toBeCloseTo(2 * p.width![1], 9);
    expect(big.hold).toBeCloseTo(4 * p.hold!, 9);
    expect(big.mass).toBeCloseTo(8 * p.mass!, 9);
  });

  it('leaves what is not known unknown', () => {
    expect(toolRating('sander', 0.1)).toMatchObject({ hold: null, width: null, top: null });
    expect(toolRating('parallel', 0.1)!.mass).toBeNull();
    expect(toolRating('flange', 0.1)).toBeNull();
  });
});
