/** Places for several robots at once that stand too far off: tried out together, as long as one of them doesn't get on. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import * as pace from '@/app/site/trial/pace';
import { trial } from '@/app/site/trial/run';
import * as spot from '@/app/site/trial/spot';
import { shareOf, spotsFor } from '@/app/site/trial/spots';
import type { Place } from '@/core/site/robots/spot/look';
import type { Item, Placement, Site } from '@/core/site/types';
import { fetchFromPack, pack, robots } from '../../../support/pack';
import { away, feed } from '../../../support/site/arms';
import { item, site } from '../../../support/site/made';

const catalog = { robots } as Catalog, LINE = [...feed(8), ...away(2, 0.6, 0.5)];
/** The same line once more, so far from the first. */
const again = (y: number, n: number): Item[] => LINE.map((i) => ({ ...i, id: i.id.replace(/\d/, (d) => `${Number(d) + n}`), at: { ...i.at, y: i.at.y + y } }));
const arm = (key: string, y: number, n: number, tool = 'parallel'): Placement => ({ key, entry: 'cad:armor-ur10e', at: { x: 3, y: y - 3, yaw: 0 }, set: { tool, from: `belt-${1 + n}`, to: `belt-${2 + n}`, stand: 0.2 } });
const stage: Site = { ...site(...LINE, ...again(7, 2)), robots: [arm('main', 0, 0), arm('r2', 7, 2)] }, FAR: Place = { at: stage.robots![0].at, stand: 0.2 };
const off = (a: Place, b: Place): number => Math.max(Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y), Math.abs(a.stand - b.stand)), isPlace = (to: Place | string): to is Place => typeof to !== 'string';

afterEach(() => vi.restoreAllMocks());

it('says how far it is, which never goes back and never quite ends', () => {
  const all = Array.from({ length: 60 }, (_, i) => shareOf(100 * i, 1500, 600));
  expect(all).toEqual([...all].sort((a, b) => a - b));
  expect([all[0], shareOf(1500, 1500, 600), all.at(-1)! < 1]).toEqual([0, 0.8, true]);
});

const { movedTo } = spot;
describe.skipIf(!pack)('places for several robots', () => {
  it('are found in one go, and they get on there', async () => {
    fetchFromPack();
    const told: number[] = [], gives = await spotsFor({ site: stage, keys: ['main', 'r2'] }, catalog, (share) => told.push(share));
    const { robots: crew, seeks, touches } = await trial(Object.entries(gives).reduce((all, [key, to]) => movedTo(all, key, to as Place), stage), catalog, { minutes: 10 });
    expect([Object.keys(gives), seeks, touches]).toEqual([['main', 'r2'], [], []]);
    for (const { parts, blocked } of crew) expect([parts > 60, blocked]).toEqual([true, 0]);
    expect([Math.min(...told) > 0, told.length > 1000, told.at(-1)! > 0.5, told.at(-1)! < 0.8]).toEqual([true, true, true, true]);
    expect(told).toEqual([...told].sort((a, b) => a - b));
    // Where they stand now is no place for them.
    expect((await trial(stage, catalog, { minutes: 10 })).seeks).toEqual(['main', 'r2']);
  });

  it('are found along with them for others that get on so far, but not for ever', async () => {
    fetchFromPack();
    const tried = vi.spyOn(pace, 'paces').mockImplementation(async (_, keys) => new Map(keys.map((key) => [key, 8])));
    const { r2 } = await spotsFor({ site: stage, keys: ['r2'] }, catalog), good = movedTo(stage, 'r2', r2 as Place);
    expect(Object.keys(await spotsFor({ site: stage, keys: ['main'], others: ['r2'] }, catalog))).toEqual(['main', 'r2']);
    const looks = async (...others: string[]) => { const told: number[] = [], gives = await spotsFor({ site: good, keys: ['main'], others }, catalog, (share) => told.push(share)); return { gives: Object.keys(gives), told }; };
    const [alone, both] = [await looks(), await looks('r2')];
    expect([alone.gives, both.gives]).toEqual([['main'], ['main']]);
    // It takes a moment more to look at the others.
    expect([both.told.length - alone.told.length, both.told[0] < alone.told[0], Math.abs(both.told.at(-1)! - alone.told.at(-1)!) < 0.02]).toEqual([1, true, true]);
    tried.mockClear();
    expect(await spotsFor({ site: good, keys: [], others: ['r2'] }, catalog)).toEqual({});
    // Another place wouldn't help one that can't hold what comes.
    const heavy = { ...stage, items: stage.items.map((i) => (i.id === 'infeed-1' ? { ...i, set: { ...i.set, what: 'carton' } } : i)), robots: [{ ...arm('main', 0, 0, 'vacuum_pad'), entry: 'cad:armor-ur5e' }] };
    expect(await spotsFor({ site: heavy, keys: [], others: ['main'] }, catalog)).toEqual({});
    expect(tried).not.toHaveBeenCalled();
  });

  it('are others for one that doesn’t get on there, also when it did before', async () => {
    fetchFromPack();
    const tries: Record<string, Place>[] = [], says = [{ main: 'Finds no way', r2: 8 }, { main: 8, r2: 'Can’t get past another robot' }, { main: 8, r2: 8 }] as const;
    vi.spyOn(pace, 'paces').mockImplementation(async ({ robots: team = [] }, keys) => {
      const said = says[tries.length];
      tries.push(Object.fromEntries(team.map(({ key, at, set }) => [key, { at, stand: Number(set!.stand) }])));
      return new Map(keys.map((key) => [key, said[key as keyof typeof said]]));
    });
    const { main, r2 } = await spotsFor({ site: stage, keys: ['main', 'r2'] }, catalog);
    expect(tries.map((t) => [t.main === undefined, t.r2 === undefined])).toEqual([[false, false], [false, false], [false, false]]);
    expect([off(tries[0].main, FAR) > 0.15, off(tries[1].main, tries[0].main) >= 0.149, off(tries[1].r2, tries[0].r2), off(tries[2].main, tries[1].main), off(tries[2].r2, tries[1].r2) >= 0.149]).toEqual([true, true, 0, 0, true]);
    expect([isPlace(main) && off(main, tries[2].main), isPlace(r2) && off(r2, tries[2].r2)]).toEqual([0, 0]);
  });

  it('aren’t where they stand now, however good that looks', async () => {
    fetchFromPack();
    vi.spyOn(pace, 'paces').mockImplementation(async (_, keys) => new Map(keys.map((key) => [key, 8])));
    const { main } = await spotsFor({ site: stage, keys: ['main'] }, catalog), { main: next } = await spotsFor({ site: movedTo(stage, 'main', main as Place), keys: ['main'] }, catalog);
    expect(off(next as Place, main as Place)).toBeGreaterThan(0.149);
  });

  it('are tried until a stack is full, and one that runs out of them goes back meanwhile', async () => {
    fetchFromPack();
    const at = (x: number): Place => ({ at: { x, y: 0, yaw: 0 }, stand: 0.4 }), says: Record<string, number | string>[] = [{ main: 'Finds no way from Belt to Belt 2', r2: 'Can’t reach Belt 4' }, { r2: 8 }];
    const found = vi.spyOn(spot, 'found').mockImplementation(function* (_, key, _there, _needs, bad = []) {
      if (key === 'r2' || bad.length < 2) yield at(bad.length);
      return 'There is no room for it where it could do that';
    });
    const tried = vi.spyOn(pace, 'paces').mockImplementation(async (_, keys) => new Map(keys.map((key) => [key, says[tried.mock.calls.length - 1][key]])));
    expect(await spotsFor({ site: stage, keys: ['main', 'r2'] }, catalog)).toEqual({ main: 'Finds no way from Belt to Belt 2', r2: at(2) });
    expect(tried.mock.calls.map(([{ robots: team = [] }, keys, , , seconds]) => [keys, team.map((r) => ({ at: r.at, stand: r.set!.stand })), seconds])).toEqual([[['main', 'r2'], [at(1), at(1)], pace.TRY], [['r2'], [FAR, at(2)], pace.TRY]]);
    expect(found).toHaveBeenCalledTimes(4);
    says.unshift({}, {}, { main: 8 });
    const pallet = item('pallet-1', 0.9, -0.2, 0, { load: 'none', high: 0.6 });
    await spotsFor({ site: { ...stage, items: [...stage.items, pallet], robots: [{ ...stage.robots![0], set: { ...stage.robots![0].set, to: 'pallet-1' } }] }, keys: ['main'] }, catalog);
    expect(tried.mock.lastCall![4]).toBe(pace.PROOF);
  });

  it('aren’t there for one that never gets on, which says why and stays where it stood', async () => {
    fetchFromPack();
    const were: Place[] = [], tried = vi.spyOn(pace, 'paces').mockImplementation(async ({ robots: team = [] }, keys) => {
      were.push(...team.filter((r) => r.key === 'main').map(({ at, set }) => ({ at, stand: Number(set!.stand) })));
      return new Map(keys.map((key) => [key, key === 'main' ? 'Finds no way from Belt to Belt 2' : 8]));
    });
    const gives = await spotsFor({ site: stage, keys: ['main', 'r2'] }, catalog);
    expect([gives.main, isPlace(gives.r2), tried.mock.calls.length]).toEqual(['Finds no way from Belt to Belt 2', true, 4]);
    for (const [i, a] of were.entries()) for (const b of were.slice(i + 1)) expect(off(a, b)).toBeGreaterThan(0.149);
    // One that couldn't do it anywhere isn't even tried.
    tried.mockClear();
    const heavy = { ...stage, items: stage.items.map((i) => (i.id === 'infeed-1' ? { ...i, set: { ...i.set, what: 'carton' } } : i)), robots: [{ ...arm('main', 0, 0, 'vacuum_pad'), entry: 'cad:armor-ur5e' }] };
    expect(await spotsFor({ site: heavy, keys: ['main'] }, catalog)).toEqual({ main: 'A carton is too heavy for it' });
    expect(await spotsFor({ site: { ...stage, items: [item('belt-1', 0, 0), item('belt-2', 3, 0)] }, keys: ['main'] }, catalog)).toEqual({ main: 'Has nothing to do there' });
    expect(tried).not.toHaveBeenCalled();
  });
});
