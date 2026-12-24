import '../../../support/stand-ins/fill';
import { describe, expect, it } from 'vitest';
import { called } from '@/core/site/edit/change';
import { alike } from '@/core/site/edit/landing/ends';
import { turned } from '@/core/site/frames';
import { layout } from '@/core/site/layout';
import { Plant } from '@/core/site/run/plant';
import { readSite } from '@/core/site/saved';
import type { Site } from '@/core/site/types';
import { arm, clicks } from '../../../support/clicks';

const WALK = ['infeed', 'belt', 'mill', 'belt', 'outfeed', 'operator'];

/** Every joint of a site, as whether both ends are at the same place. */
function joints(site: Site): [string, string, boolean][] {
  const { items, next } = layout(site), at = (item: string, port: string) => items.get(item)!.ports.find((p) => p.id === port)!.at;
  const all = [...next].map(([from, to]): [string, string, boolean] => { const [item, port] = from.split('.'); return [item, to.item, alike(at(item, port), at(to.item, to.port))]; });
  return all.sort(([a], [b]) => (a < b ? 1 : -1));
}

const spots = (site: Site, turn = 0) => Object.fromEntries(site.items.map(({ id, at }) => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [id, [c * at.x + s * at.y, c * at.y - s * at.x, turned(at.yaw - turn)].map((v) => Math.round(v * 1e3) / 1e3 + 0)];
}));

/** How many finished parts leave the site in so many seconds. */
function finished(site: Site, seconds: number): number {
  const plant = new Plant(site), gone = new Set<string>();
  for (let t = 0, last: string[] = []; t < seconds; t++) {
    plant.advance(1);
    last.filter((id) => !plant.goods.has(id)).forEach((id) => gone.add(id));
    last = [...plant.goods.values()].filter((g) => g.done.length && g.on === 'outfeed-1').map((g) => g.id);
  }
  return gone.size;
}

describe('a line put together by clicks alone', () => {
  const { site, notes, ids } = clicks(WALK, { robots: arm() });

  it('lies across the view, the mill behind it, with 1.2 m for whoever loads it', () => {
    expect(ids).toEqual(['infeed-1', 'belt-1', 'mill-1', 'belt-2', 'outfeed-1', 'operator-1']);
    const { 'infeed-1': start, 'belt-1': one, 'belt-2': two, 'outfeed-1': last, 'operator-1': who, 'mill-1': mill } = spots(site);
    expect(start).toEqual([-3, 1.5, 0]);
    expect([one[1], two[1], last[1], who[1]]).toEqual([1.5, 1.5, 1.5, 1.5]);
    expect([one, two, last].map((s) => s[2])).toEqual([0, 0, 0]);
    // From the end of one belt to the start of the next, and the working place in the middle of that.
    expect([two[0] - 1 - (one[0] + 1), who[0] - (one[0] + 1)]).toEqual([expect.closeTo(1.2, 9), expect.closeTo(0.6, 9)]);
    expect([mill[1] > 1.5, mill[2]]).toEqual([true, expect.closeTo(-Math.PI / 2, 3)]);
  });

  it('joins every end exactly, and brings what the mill takes', () => {
    expect(joints(site)).toEqual([['infeed-1', 'belt-1', true], ['belt-2', 'outfeed-1', true]]);
    expect(notes).toEqual(['Parts in now brings metal blocks.']);
    expect(site.items.find((i) => i.id === 'operator-1')!.set).toMatchObject({ from: 'belt-1', at: 'mill-1', to: 'belt-2' });
    expect(readSite(JSON.parse(JSON.stringify(site)))).toEqual(site);
  });

  it('runs: finished parts leave at its end', () => {
    expect(finished(site, 240)).toBeGreaterThan(2);
  });

  it('is the same from every side, turned with the view', () => {
    for (const turn of [Math.PI / 2, Math.PI, -Math.PI / 2]) expect(spots(clicks(WALK, { robots: arm(), view: { x: 0, y: 0, yaw: turn } }).site, turn)).toEqual(spots(site));
  });

  it('works with the operator before the second belt, and with the operator before the mill has anything beside it', () => {
    const early = clicks(['infeed', 'belt', 'mill', 'operator', 'mill-1', 'belt', 'outfeed']), who = (s: Site) => s.items.find((i) => i.id === 'operator-1')!;
    expect(early.notes).toEqual(['Parts in now brings metal blocks.', `${called(who(early.site))} now brings things to Belt 2.`]);
    expect(who(early.site).set).toMatchObject({ from: 'belt-1', at: 'mill-1', to: 'belt-2' });
    expect(finished(early.site, 240)).toBeGreaterThan(2);
  });
});
