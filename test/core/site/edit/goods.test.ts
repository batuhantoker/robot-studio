import { describe, expect, it } from 'vitest';
import { looseData, remade } from '@/core/site/edit/goods';
import { typeOf } from '@/core/site/goods';
import { layout } from '@/core/site/layout';
import { resized } from '@/core/site/loose/change';
import type { LooseData } from '@/core/site/loose/data';
import { idOf } from '@/core/site/products/own/id';
import { Plant } from '@/core/site/run/plant';
import { LIMITS } from '@/core/site/saved';
import type { Site } from '@/core/site/types';
import { item, site } from '../../../support/site/made';

const CRATE: LooseData = { like: 'tote', name: 'Crate', size: [0.5, 0.4, 0.3] }, ID = idOf(CRATE);
const set = (s: Site, id: string) => s.items.find((i) => i.id === id)!.set;

describe('a loose good that is changed on a stage', () => {
  it('leaves the one that comes with the studio as it is, and is one of the stage’s own from now on, for this thing', () => {
    const was = site(item('infeed-1', 0, 0, 0, { what: 'tote' }), item('infeed-2', 3, 0, 0, { what: 'tote' })), now = remade(was, 'infeed-1', 'what', CRATE);
    expect([now.goods, set(now, 'infeed-1'), set(now, 'infeed-2')]).toEqual([{ [ID]: CRATE }, { what: ID }, { what: 'tote' }]);
    expect(typeOf(String(layout(now).items.get('infeed-1')!.it.set.what)).size).toEqual([0.5, 0.4, 0.3]);
  });

  it('is changed wherever it is once it is the stage’s own, and only there', () => {
    const mine = { ...site(item('infeed-1', 0, 0, 0, { what: ID }), item('split-1', 3, 0, 0, { sends: ID }), item('pallet-1', 6, 0, 0, { load: ID, layers: 2 }), item('trolley-1', 9, 0)), goods: { [ID]: CRATE } };
    const heavy: LooseData = { ...CRATE, mass: 9 }, next = remade(mine, 'pallet-1', 'load', heavy), to = idOf(heavy);
    expect([next.goods, ...['infeed-1', 'split-1', 'pallet-1', 'trolley-1'].map((id) => set(next, id))]).toEqual([{ [to]: heavy }, { what: to }, { sends: to }, { load: to, layers: 2 }, {}]);
  });

  it('keeps the layers of a pallet that begins with others', () => {
    const all = remade(site(item('pallet-1', 0, 0, 0, { load: 'tote', totes: 2 })), 'pallet-1', 'load', CRATE);
    expect([set(all, 'pallet-1').layers, new Plant(all).on('pallet-1').length]).toEqual([2, 8]);
  });

  it('is the one again that it is like once nothing about it is different, where that one can be', () => {
    const plain = (id: string, key: string, from: Site) => remade({ ...from, goods: { [ID]: CRATE } }, id, key, { like: 'tote' });
    const feed = plain('infeed-1', 'what', site(item('infeed-1', 0, 0, 0, { what: ID }))), cart = plain('trolley-1', 'load', site(item('trolley-1', 0, 0, 0, { load: ID })));
    expect([feed.goods, set(feed, 'infeed-1')]).toEqual([undefined, { what: 'tote' }]);
    // A trolley has no totes of the studio's to choose from.
    expect([cart.goods, set(cart, 'trolley-1')]).toEqual([{ [idOf({ like: 'tote' })]: { like: 'tote' } }, { load: idOf({ like: 'tote' }) }]);
  });

  it('is nothing new where it can’t be, or is what it was', () => {
    const was = remade(site(item('infeed-1')), 'infeed-1', 'what', CRATE);
    expect([remade(was, 'infeed-1', 'what', { ...CRATE, mass: 900 }), remade(was, 'infeed-1', 'what', { ...CRATE })]).toEqual([was, was]);
    expect(remade(was, 'infeed-1', 'what', CRATE)).toBe(was);
  });

  it('makes room among those that are nowhere on the stage, the oldest first', () => {
    let now = site(item('infeed-1'), item('infeed-2', 3, 0));
    now = remade(now, 'infeed-2', 'what', CRATE);
    // Choosing another one leaves the last of them in the stage's list.
    for (let i = 0; i < 20; i++) now = remade({ ...now, items: now.items.map((o) => (o.id === 'infeed-1' ? { ...o, set: {} } : o)) }, 'infeed-1', 'what', resized({ like: 'box' }, [0.2 + i / 100, 0.2, 0.2]));
    const kept = Object.entries(now.goods!);
    expect([kept.length, kept[0], kept.at(-1)![1].size]).toEqual([LIMITS.goods, [ID, CRATE], [0.39, 0.2, 0.2]]);
  });
});

it('is known to whoever gets the stage as it is, without having read it', () => {
  // A worker gets it like that, and nobody there has heard of this one.
  const data: LooseData = { like: 'box', name: 'Sent box', size: [0.25, 0.25, 0.1] }, sent = { ...site(item('infeed-1', 0, 0, 0, { what: idOf(data) })), goods: { [idOf(data)]: data } };
  expect(layout(sent).items.get('infeed-1')!.it.set.what).toBe(idOf(data));
});

it('tells how a good is written down on a stage', () => {
  const own = { ...site(), goods: { [ID]: CRATE } };
  expect(['tote', ID, 'none', 'car/roof'].map((what) => looseData(own, what))).toEqual([{ like: 'tote' }, CRATE, null, null]);
});
