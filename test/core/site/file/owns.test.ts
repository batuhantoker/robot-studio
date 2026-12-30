/** Loose goods of a stage's own in a file: by a name, which things then have for them. */
import { describe, expect, it } from 'vitest';
import { over, siteFrom } from '@/core/site/file/read';
import { type SiteFile, fileOf, textOf } from '@/core/site/file/write';
import { layout } from '@/core/site/layout';
import type { LooseData } from '@/core/site/loose/data';
import { idOf } from '@/core/site/products/own/id';
import { readSite } from '@/core/site/saved';

const CRATE: LooseData = { like: 'tote', name: 'Fruit crate', size: [0.5, 0.4, 0.3], mass: 12 }, BOLT: LooseData = { like: 'bar', name: 'Bolt', size: [0.04, 0.04, 0.1] };
const FILE: SiteFile = {
  name: 'Fruit', goods: { 'fruit-crate': CRATE, bolt: BOLT },
  things: { 'infeed-1': { place: [0, 0], what: 'fruit-crate' }, 'pallet-1': { place: [3, 0], load: 'bolt' }, 'split-1': { place: [6, 0], sends: 'fruit-crate' }, 'shelf-1': { place: [9, 0], type: 'flow', boxes: 'tote' } },
};
const wrong = (raw: unknown): string[] => siteFrom(raw).wrong;

describe('goods of a stage’s own in a file', () => {
  it('are what things have that name them, and are written the same way again', () => {
    const { site, wrong: none } = siteFrom(FILE), set = (id: string) => layout(site).items.get(id)!.it.set;
    expect(none).toEqual([]);
    expect([set('infeed-1').what, set('pallet-1').load, set('split-1').sends, set('shelf-1').boxes]).toEqual([idOf(CRATE), idOf(BOLT), idOf(CRATE), 'tote']);
    expect(fileOf(site)).toEqual(FILE);
    expect(textOf(fileOf(site))).toContain('"goods": {\n    "fruit-crate": { "like": "tote", "name": "Fruit crate", "size": [0.5, 0.4, 0.3], "mass": 12 },\n    "bolt": {');
  });

  it.each<[string, SiteFile, string[]]>([
    ['is no list', { goods: 3 as never }, ['“goods” is a list of them by name: { "crate": { "like": "tote", "size": [0.5, 0.4, 0.3] } }.']],
    ['has the name of one that comes with the studio', { goods: { tote: CRATE } }, ['goods: tote is there already. Give yours another name.']],
    ['has a name with a space', { goods: { 'My crate': CRATE } }, ['goods: “My crate” can’t be the name of one. It is small letters, numbers and dashes, as in fruit-crate.']],
    ['is too heavy, which is told once', { goods: { crate: { ...CRATE, mass: 99 } }, things: { 'infeed-1': { place: [0, 0], what: 'crate' } } }, ['crate: mass goes from 0.01 to 50 kg, not 99.']],
    ['isn’t there', { goods: { crate: CRATE }, things: { 'infeed-1': { place: [0, 0], what: 'crates' } } }, ['infeed-1: what is carton, box, tote, blank, bar, parcel or crate, not “crates”.']],
    ['can’t be there', { goods: { crate: CRATE, bolt: BOLT }, things: { 'shelf-1': { place: [0, 0], type: 'flow', boxes: 'bolt' } } }, ['shelf-1: boxes is carton, tote, none or crate, not “bolt”.']],
  ])('are told about when one %s', (_, raw, says) => expect(wrong(raw)).toEqual(says));

  it('are too many at some point', () => {
    const goods = Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`crate-${i}`, { ...CRATE, mass: i + 1 }]));
    expect(wrong({ goods })).toEqual(['A stage holds up to 12 goods, not 13.']);
  });

  it('come from what a file starts from, with others and with the same ones changed', () => {
    const both = over(FILE, { goods: { bolt: { ...BOLT, mass: 1 }, can: { like: 'bar', name: 'Can' } } });
    expect(both.goods).toEqual({ 'fruit-crate': CRATE, bolt: { ...BOLT, mass: 1 }, can: { like: 'bar', name: 'Can' } });
    expect(over({ things: {} }, { things: {} })).toEqual({ things: {}, robots: {} });
  });

  it('get a number where two have the same name', () => {
    const { site } = siteFrom({ goods: { a: CRATE, b: { ...CRATE, mass: 5 } }, things: { 'infeed-1': { place: [0, 0], what: 'b' } } }), file = fileOf(site);
    expect([Object.keys(file.goods!), file.things!['infeed-1']!.what]).toEqual([['fruit-crate', 'fruit-crate-2'], 'fruit-crate-2']);
  });
});

describe('goods of a stage’s own that were saved', () => {
  it('are known by the names that they had, whatever they are called now', () => {
    // Nobody has spoken of this one before.
    const crate: LooseData = { ...CRATE, name: 'Saved crate' }, kept = readSite({ items: [{ id: 'infeed-1', kind: 'infeed', at: { x: 0, y: 0, yaw: 0 }, set: { what: 'old~1' } }], goods: { 'old~1': crate } })!;
    expect([kept.goods, kept.items[0].set]).toEqual([{ [idOf(crate)]: crate }, { what: idOf(crate) }]);
  });

  it('leave what isn’t there or can’t be as it comes', () => {
    siteFrom(FILE);
    const of = (goods: unknown, what: string) => { const is = readSite({ items: [{ id: 'infeed-1', kind: 'infeed', at: { x: 0, y: 0, yaw: 0 }, set: { what } }], goods })!; return [is.goods, is.items[0].set]; };
    // It is known from another stage, but this one doesn't have it.
    expect(of(undefined, idOf(CRATE))).toEqual([undefined, {}]);
    expect(of({ 'bad~1': { ...CRATE, mass: -3 } }, 'bad~1')).toEqual([undefined, {}]);
    expect(of({ 'good~1': CRATE }, 'tote')).toEqual([{ [idOf(CRATE)]: CRATE }, { what: 'tote' }]);
  });
});
