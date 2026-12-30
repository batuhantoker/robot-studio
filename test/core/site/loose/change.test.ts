import { describe, expect, it } from 'vitest';
import { colored, renamed, resized, weighed } from '@/core/site/loose/change';
import type { LooseData } from '@/core/site/loose/data';

const TOTE: LooseData = { like: 'tote' }, CRATE: LooseData = { like: 'tote', name: 'Crate', size: [0.5, 0.4, 0.3], mass: 12, color: '#d9822b' };

describe('a loose good that is changed', () => {
  it('is as large as asked, as far as anything loose can be', () => {
    expect([resized(TOTE, [0.5, 0.4, 0.3]), resized(TOTE, [2, 0.01, 0.123456])]).toEqual([{ like: 'tote', size: [0.5, 0.4, 0.3] }, { like: 'tote', size: [0.6, 0.03, 0.123] }]);
  });

  it('has no size of its own any more once it is as large as what it is like', () => expect(resized(CRATE, [0.6, 0.4, 0.22])).toEqual({ like: 'tote', name: 'Crate', mass: 12, color: '#d9822b' }));

  it('stays as wide as it is long where it is round, and no wider than a belt', () => {
    expect([resized({ like: 'bar' }, [0.2, 0.054, 0.1]), resized({ like: 'bar' }, [0.6, 0.6, 0.3])]).toEqual([{ like: 'bar', size: [0.2, 0.2, 0.1] }, { like: 'bar', size: [0.4, 0.4, 0.3] }]);
  });

  it('weighs what it is told to, and what it would anyway isn’t kept', () => {
    expect([weighed(TOTE, 12), weighed(TOTE, 6), weighed(CRATE, 0), weighed(CRATE, 99).mass]).toEqual([{ like: 'tote', mass: 12 }, TOTE, { ...CRATE, mass: 0.01 }, 50]);
    // 6 kg for 0.6 × 0.4 × 0.22 m is 6.8 kg for this size.
    expect(weighed(CRATE, 6.8)).toEqual({ like: 'tote', name: 'Crate', size: [0.5, 0.4, 0.3], color: '#d9822b' });
  });

  it('takes a name, and goes by that of what it is like without one', () => {
    expect([renamed(TOTE, 'Bin'), renamed(CRATE, ''), renamed(CRATE, 'Tote').name, renamed({ ...CRATE, one: 'x', many: 'y' }, 'Bin')]).toEqual([{ like: 'tote', name: 'Bin' }, { like: 'tote', size: [0.5, 0.4, 0.3], mass: 12, color: '#d9822b' }, undefined, { ...CRATE, name: 'Bin' }]);
  });

  it('takes a color, and comes in its own without one', () => expect([colored(TOTE, '#ffffff'), colored(CRATE, '').color]).toEqual([{ like: 'tote', color: '#ffffff' }, undefined]));
});
