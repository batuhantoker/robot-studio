/** Changing the parts of a build and finding a partner for one, on made-up parts. */
import { describe, expect, it, vi } from 'vitest';
import type { PartsInfo } from '@/core/build/choices';
import type { ArmPart, BasePart } from '@/core/build/parts/types';
import type { RobotBuild } from '@/core/build/recipe';
import { ARM, CART, arm, base, rating } from './checks/parts';

const BASES: Record<string, BasePart> = {
  cart: CART,
  small: base({ size: [0.2, 0.2], span: [0.2, 0.2, 0.15, 0.15], stance: [[0.15, 0.12], [-0.15, 0.12], [-0.15, -0.12], [0.15, -0.12]] }, rating(8, 4)),
  secret: base({}, rating(60, null)),
  aft: base({ stance: [[0, 0.25], [-0.6, 0.25], [-0.6, -0.25], [0, -0.25]], com: [-0.3, 0, -0.2] }, rating(20, 50)),
};
const ARMS: Record<string, ArmPart> = {
  arm: ARM,
  giant: arm({ radius: 0.35, reach: 2.5 }, rating(400, 100)),
  weak: arm({}, rating(6, 0.65)),
  bare: arm({}, rating(10, 12)),
};
vi.mock('@/core/build/parts/table', () => ({ basePart: (id: string) => BASES[id] ?? null, armPart: (id: string) => ARMS[id] ?? null }));
const { changed, loadoutOf, pairUp, whyNot } = await import('@/core/build/choices');

const info: PartsInfo = {
  name: (id) => id.toUpperCase(),
  maker: (id) => ({ aft: 'A', weak: 'A' })[id] ?? 'B',
  tool: (_, kind) => (kind === 'spindle' ? { kg: 50, length: 0.2 } : kind ? { kg: 0.4, length: 0.1 } : { kg: 0, length: 0 }),
  grips: (id) => id !== 'bare',
  takes: (id) => id !== 'bare',
};
const build: RobotBuild = { base: 'cart', arm: 'arm', tool: 'parallel', at: { x: 0, y: 0, yaw: 0 }, load: 1 };

describe('changing a build', () => {
  it('keeps the arm on the new deck', () => {
    const out = changed(build, { at: { x: 0.2, y: 0.1, yaw: 1 } });
    expect(out.at).toEqual({ x: 0.2, y: 0.1, yaw: 1 });
    expect(changed(out, { base: 'small' })).toEqual({ ...build, base: 'small', at: { x: 0, y: 0, yaw: 1 } });
  });

  it('leaves the place alone while a part isn’t known', () => {
    expect(changed(build, { base: 'gone', at: { x: 1, y: 1, yaw: 0 } })).toEqual({ ...build, base: 'gone', at: { x: 1, y: 1, yaw: 0 } });
    expect(loadoutOf({ ...build, arm: 'gone' }, info)).toBeNull();
    expect(whyNot({ ...build, arm: 'gone' }, 'arm', info)).toBeNull();
  });

  it('lifts no more than a build can keep', () => {
    expect(changed(build, { load: 5000 }).load).toBe(1000);
    expect(changed(build, { load: 999.5 }).load).toBe(999.5);
  });

  it('gives the checks the parts, the tool on that arm and the names to use', () => {
    expect(loadoutOf(build, info)).toEqual({ base: CART, arm: ARM, at: build.at, tool: { kg: 0.4, length: 0.1 }, load: 1, names: { base: 'CART', arm: 'ARM' } });
  });

  it('says why a part won’t do, and blames only that part', () => {
    expect(whyNot(build, 'arm', info)).toBeNull();
    expect(whyNot({ ...build, arm: 'giant' }, 'arm', info)).toBe('Too heavy');
    expect(whyNot({ ...build, arm: 'weak' }, 'arm', info)).toBe("Can't lift 1 kg");
    expect(whyNot({ ...build, arm: 'weak' }, 'base', info)).toBeNull();
    expect(whyNot({ ...build, tool: 'spindle' }, 'tool', info)).toBe('Too heavy');
    expect(whyNot({ ...build, arm: 'giant', tool: 'suction' }, 'tool', info)).toBeNull();
  });
});

describe('a partner for a part', () => {
  it('is one that works, can hold something and has all its figures', () => {
    expect(pairUp('cart', ['giant', 'bare', 'arm'], info)).toEqual(build);
    expect(pairUp('arm', ['secret', 'small', 'cart'], info)).toEqual(build);
  });

  it('is asked to lift less where that is what it can do', () => {
    expect(pairUp('cart', ['weak'], info)).toMatchObject({ arm: 'weak', load: 0.2 });
  });

  it('stands between the wheels where the middle of the deck would tip it over', () => {
    const { at } = pairUp('aft', ['arm'], info)!;
    expect(at.x).toBeLessThan(0);
    expect(at.y).toBe(0);
  });

  it('comes from the same maker before another, and first in the list among equals', () => {
    expect(pairUp('arm', ['aft', 'cart'], info)!.base).toBe('cart');
    ARMS.twin = ARM;
    expect(pairUp('cart', ['twin', 'arm'], info)!.arm).toBe('twin');
    expect(pairUp('cart', ['arm', 'twin'], info)!.arm).toBe('arm');
  });

  it('is found even where none works, and is null where there is none', () => {
    expect(pairUp('small', ['giant'], info)).toMatchObject({ base: 'small', arm: 'giant' });
    expect(pairUp('cart', [], info)).toBeNull();
  });
});
