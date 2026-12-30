import { describe, expect, it } from 'vitest';
import { kindOf } from '@/core/site/kinds';
import { looseIds, looseOf } from '@/core/site/loose/all';
import { isTaken } from '@/core/site/loose/taken';
import { ownGood } from '../../../support/site/made';

const takes = (kind: string, ...whats: string[]): boolean[] => whats.map((what) => isTaken(kindOf(kind)!, what));

describe('what a thing takes in', () => {
  it.each(['rollers', 'sorter', 'sealer'])('is for the %s what comes with the studio and fits its own rule', (id) => {
    const kind = kindOf(id)!;
    expect(looseIds().filter((what) => kind.carries!(looseOf(what)!)).sort()).toEqual([...kind.takes!].sort());
  });

  it('is on rollers and on a loop all that is wide enough, whatever it is like', () => {
    const [bin, block, stick] = [ownGood({ like: 'tote', size: [0.2, 0.2, 0.1] }), ownGood({ like: 'blank', size: [0.3, 0.25, 0.1] }), ownGood({ like: 'carton', size: [0.6, 0.1, 0.1] })];
    for (const kind of ['rollers', 'sorter']) expect(takes(kind, bin, block, stick)).toEqual([true, true, false]);
  });

  it('is for a sealer only what has flaps, and isn’t too low for its tape', () => {
    expect(takes('sealer', ownGood({ like: 'carton', size: [0.3, 0.3, 0.12] }), ownGood({ like: 'carton', size: [0.3, 0.3, 0.11] }), ownGood({ like: 'tote', size: [0.3, 0.3, 0.2] }))).toEqual([true, false, false]);
  });

  it('is for a machine what is like its blank and just as large', () => {
    const [cast, large] = [ownGood({ like: 'blank', name: 'Cast block' }), ownGood({ like: 'blank', size: [0.14, 0.05, 0.06] })];
    for (const kind of ['mill', 'press']) expect(takes(kind, 'blank', cast, large, 'bar')).toEqual([true, true, false, false]);
    expect(takes('lathe', 'bar', ownGood({ like: 'bar', name: 'Brass bar' }), cast)).toEqual([true, true, false]);
  });

  it('is anything for a belt, and nothing that is built on a line for rollers', () => expect([...takes('belt', 'car', 'blank'), ...takes('rollers', 'car', 'car/roof')]).toEqual([true, true, false, false]));
});
