/** Prices: each says where it is from and when it was looked up, and an estimate what it rests on. */
import { describe, expect, it } from 'vitest';
import { armFit } from '@/cad/assembly/mjcf/mounts';
import { armPart } from '@/core/build/parts/table';
import prices from '@/core/cost/prices.json';
import { armPrice, toolPrice } from '@/core/cost/table';
import type { Price } from '@/core/cost/types';
import { EFFECTOR_LIST } from '@/core/robot/effectors/kinds';
import { toolProduct } from '@/core/robot/effectors/products';
import { READY } from '@/core/site/ready/all';

const { arms, sizes, tools, round } = prices as unknown as Record<'arms' | 'sizes' | 'tools' | 'round', Record<string, Price | string>>;
const all = Object.entries({ ...arms, ...sizes, ...tools, ...round }).filter((p): p is [string, Price] => typeof p[1] !== 'string');
/** What arms of a size lift (kg). */
const LIFTS: Record<string, [number, number]> = { light: [0, 14], mid: [15, 59], heavy: [60, 249], huge: [250, 1000] };

describe('the prices', () => {
  it.each(all)('of %s have a source and a day', (_, { low, high, estimate, source, also = [], seen, note }) => {
    expect(low).toBeGreaterThan(0);
    expect(high).toBeGreaterThanOrEqual(low);
    for (const page of [source, ...also]) expect(new URL(page).protocol).toBe('https:');
    expect(new Date(seen).toISOString().slice(0, 10)).toBe(seen);
    if (estimate || note) expect(note).toMatch(/^[A-Z].+\.$/);
  });

  it('are for arms that take a tool, and for tools that are drawn after a product', () => {
    expect(Object.keys(arms).filter((id) => !armPart(id) || !armFit(id))).toEqual([]);
    expect(Object.keys(tools).filter((kind) => !toolProduct(kind as never))).toEqual([]);
    expect(EFFECTOR_LIST.filter((e) => e.grips && !toolPrice(e.kind)).map((e) => e.kind)).toEqual([]);
  });

  it('go by the size of an arm where nobody shows one for it', () => {
    const by = Object.entries(arms).filter((a): a is [string, string] => typeof a[1] === 'string');
    expect(by.length).toBeGreaterThan(20);
    for (const [id, size] of by) {
      const lifts = armPart(id)!.rating!.payload!, [least, most] = LIFTS[size];
      expect(lifts >= least && lifts <= most, `${id} lifts ${lifts} kg`).toBe(true);
      expect(armPrice(id)).toEqual({ ...(sizes[size] as Price), estimate: true });
    }
  });

  it('are there for the robots of the ready-made stages', () => {
    const own = READY.flatMap((r) => r.robots ?? []).flatMap((r) => Object.values(r).flat()).filter((v): v is string => typeof v === 'string' && v.startsWith('cad:')).map((v) => v.slice(4).split('&')[0]);
    expect(own.length).toBeGreaterThan(4);
    expect(own.filter((id) => !armPrice(id))).toEqual([]);
  });

  it('are not known for what isn’t in the table', () => {
    expect([armPrice('armor-par6'), armPrice('toString'), armPrice(''), toolPrice('torch')]).toEqual([null, null, null, null]);
  });
});
