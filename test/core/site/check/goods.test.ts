import { describe, expect, it } from 'vitest';
import { infeed } from '@/core/site/belts/feeds';
import { goods, refused } from '@/core/site/check/goods';
import { layout } from '@/core/site/layout';
import type { Item, Settings } from '@/core/site/types';
import { told } from '../../../support/site/checks';
import { chain, item, joined, ownGood, portsOf, site } from '../../../support/site/made';

const says = (...items: Item[]) => { const all = layout(site(...items)); return goods(all).map((p) => told(all, p)); };
const mendedBy = (...items: Item[]) => goods(layout(site(...items)))[0].tries![0]().items;
const from = { x: 0, y: 0, yaw: 0 }, line = (what: string, ...rest: [string, Settings?][]) => chain(from, ['infeed-1', { what }], ...rest);

describe('goods that come to what can’t take them', () => {
  it('are told, with what it does take, and the feed brings that', () => {
    const items = line('blank', ['belt-1'], ['rollers-1']);
    expect(says(...items)).toEqual(['Rollers takes cartons, small boxes, totes, and parcels, but metal blocks come. [Bring cartons]']);
    expect([items[0].set.what, mendedBy(...items)[0].set.what ?? infeed.fields.what.start]).toEqual(['blank', 'carton']);
    expect(says(...line('tote', ['belt-1'], ['rollers-1']))).toEqual([]);
  });

  it('are the stage’s own where those are too small or too large, by their name', () => {
    const [bolts, crates] = [ownGood({ like: 'blank', name: 'Bolt', size: [0.05, 0.05, 0.05] }), ownGood({ like: 'blank', name: 'Cast block', size: [0.3, 0.25, 0.1] })], cast = ownGood({ like: 'blank', name: 'Brass block', mass: 3 });
    expect(says(...line(bolts, ['belt-1'], ['rollers-1']))).toEqual(['Rollers takes cartons, small boxes, totes, and parcels, but bolts come. [Bring cartons]']);
    expect(says(...line(crates, ['belt-1'], ['rollers-1']))).toEqual([]);
    const milled = (what: string) => says(...line(what, ['belt-1']), item('mill-1', 0, 4), item('operator-1', 0, 2, 0, { at: 'mill-1', from: 'belt-1' }));
    expect([milled(crates), milled(cast)]).toEqual([['CNC mill takes metal blocks, but cast blocks come. [Bring metal blocks]'], []]);
  });

  it('are no longer brought where they are the wrong ones, and all the others still are', () => {
    const items = line(ownGood({ like: 'tote', name: 'Crate', size: [0.5, 0.4, 0.3] }), ['merge-1'], ['rollers-1']), side = portsOf(items[1]).find((p) => p.id === 'side')!.at;
    const mended = mendedBy(...items, joined('infeed-2', { what: 'bar' }, 'out', side));
    expect(mended.filter((i) => i.kind === 'infeed').map((i) => i.set.what === items[0].set.what)).toEqual([true, false]);
  });

  it('go no further than there', () => {
    const items = line('blank', ['rollers-1'], ['belt-1'], ['rollers-2']);
    expect([...refused(layout(site(...items))).keys()]).toEqual(['rollers-1']);
  });

  it('are kept apart by a split that sends one kind aside', () => {
    const split = (sends: string) => {
      const items = line('box', ['belt-1'], ['split-1', { sends }]), [, side] = portsOf(items.at(-1)!).filter((p) => p.way === 'out');
      return says(...items, ...chain(side.at, ['rollers-1']), ...chain(portsOf(items.at(-1)!).find((p) => p.id === 'out')!.at, ['rollers-2']));
    };
    expect([split('blank'), split('box')]).toEqual([[], []]);
    const mixed = line('blank', ['split-1', { sends: 'blank' }]), side = portsOf(mixed[1]).find((p) => p.id === 'side')!.at, on = portsOf(mixed[1]).find((p) => p.id === 'out')!.at;
    expect(says(...mixed, ...chain(on, ['rollers-1']))).toEqual([]);
    expect(says(...mixed, ...chain(side, ['rollers-1']))).toHaveLength(1);
    // One of the stage's own goes aside with what it is like.
    const own = [chain(from, ['infeed-1', { what: ownGood({ like: 'blank', name: 'Bolt', size: [0.05, 0.05, 0.05] }) }], ['split-1', { sends: 'blank' }])].flat();
    expect([on, side].map((at) => says(...own, ...chain(at, ['rollers-1'])).length)).toEqual([0, 1]);
  });

  it('are what a machine gets by hand when nothing there will do for it', () => {
    const mill = item('mill-1', 0, 4), feed = chain(from, ['infeed-1', { what: 'carton' }], ['belt-1']);
    const works = (set: Settings) => ({ ...item('operator-1', 0, 2), set });
    const all = layout(site(mill, ...feed, works({ at: 'mill-1', from: 'belt-1' })));
    expect(goods(all).map((p) => told(all, p))).toEqual(['CNC mill takes metal blocks, but cartons come. [Bring metal blocks]']);
  });
});
