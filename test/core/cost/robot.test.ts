/** The parts of a robot on a stage, and what they add up to. */
import { describe, expect, it } from 'vitest';
import { type Bought, partsOf, totalOf, warned } from '@/core/cost/robot';
import { ROUND, armPrice, toolPrice } from '@/core/cost/table';
import { toolProduct } from '@/core/robot/effectors/products';

const HAND = toolProduct('parallel')!.size, hand = (size = HAND): Bought['tool'] => ({ kind: 'parallel', label: 'Parallel gripper', size });
const ids = (bought: Bought) => partsOf(bought).map((p) => p.id);
const cobot: Bought = { arm: 'armor-ur10e', title: 'UR10e', tool: hand(), stand: 0.8 }, fast: Bought = { arm: 'armor-kuka-kr16', title: 'KR 16', tool: hand(), stand: 0 };

describe('the parts of a robot', () => {
  it('have a stand where it is on one, and a fence where it can’t work beside people', () => {
    expect(ids(cobot)).toEqual(['arm', 'tool', 'stand']);
    expect(ids(fast)).toEqual(['arm', 'tool', 'fence', 'safety']);
    expect(partsOf(cobot)[2]).toMatchObject({ note: '0.8 m high.', price: ROUND.stand });
  });

  it('come with a word on fences for arms beside people, and on paint that could catch fire', () => {
    expect(warned('armor-ur10e', 'parallel')).toMatch(/^No fence is in it.* risk assessment has to confirm that\.$/);
    expect(warned('armor-ur10e', 'spray_gun')).toMatch(/^No fence is in it.* explosion-proof\.$/);
    expect(['armor-kuka-kr16', 'armor-par6'].map((arm) => warned(arm, 'parallel'))).toEqual(['', '']);
    expect(warned('armor-kuka-kr16', 'spray_gun')).toMatch(/^Where paint mist/);
    expect(warned('armor-kuka-kr16', 'scanner')).toMatch(/^The scanner measures only where its camera system sees it/);
  });

  it('are on its base where it drives, and nothing is known of what that costs', () => {
    const [base, ...others] = partsOf({ ...cobot, base: 'MiR250' });
    expect(base).toMatchObject({ id: 'base', name: 'MiR250', price: null });
    expect(others.map((p) => p.id)).toEqual(['arm', 'tool']);
  });

  it('say when the tool is larger than the one its price is for', () => {
    const tool = (size: number) => partsOf({ ...cobot, tool: hand(size) })[1];
    expect(tool(HAND)).toEqual({ id: 'tool', name: 'Parallel gripper', note: 'Like the Robotiq Hand-E.', price: toolPrice('parallel') });
    expect(tool(1.2 * HAND).price).toEqual(toolPrice('parallel'));
    expect(tool(2 * HAND).price).toEqual({ ...toolPrice('parallel'), estimate: true, note: 'This one is 2.0 times as large.' });
    // What there is to know of the price stays.
    const soft = partsOf({ ...cobot, tool: { kind: 'soft_gripper', label: 'Soft gripper', size: 9 } })[1];
    expect(soft.price!.note).toMatch(/^Its fingers are bought separately\. This one is /);
    expect(partsOf({ ...cobot, tool: { kind: 'torch', label: 'Welding torch', size: HAND } })[1]).toMatchObject({ note: '', price: null });
  });
});

describe('what they add up to', () => {
  it('is the lowest of all and the highest of all', () => {
    const [arm, tool] = [armPrice('armor-ur10e')!, toolPrice('parallel')!];
    expect(totalOf(partsOf(cobot))).toEqual({ low: arm.low + tool.low + ROUND.stand.low, high: arm.high + tool.high + ROUND.stand.high, estimate: false, unpriced: 0 });
  });

  it('says what is an estimate in it, and what has no price', () => {
    expect(totalOf(partsOf(fast))).toMatchObject({ estimate: true, unpriced: 0 });
    expect(totalOf(partsOf({ ...cobot, base: 'MiR250' }))).toMatchObject({ estimate: false, unpriced: 1 });
    expect(totalOf([])).toEqual({ low: 0, high: 0, estimate: false, unpriced: 0 });
  });
});
