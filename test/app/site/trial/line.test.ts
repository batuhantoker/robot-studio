/** Better places at a line for robots of the library, as they come from it: heavy ones that weld and put on panels, as in the car plant. */
import { describe, expect, it, vi } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { betterOn } from '@/app/site/trial/line';
import { opened } from '@/app/site/trial/open';
import * as open from '@/app/site/trial/open';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import { eased } from '@/core/site/robots/spot/line/station';
import type { Site } from '@/core/site/types';
import { fetchFromPack, pack, robots } from '../../../support/pack';
import { both, line } from '../../../support/site/car/line';

const shelf = { robots } as Catalog, WELDER = 'armor-fanuc-r2000ic-165f';
const SUV: OwnData = { like: 'car', name: 'SUV', size: [4.5, 1.95, 1.65] }, id = idOf(SUV);
const suvs = ({ items, ...site }: Site): Site => ({ ...site, products: { [id]: SUV }, items: items.map((i) => ({ ...i, set: { ...i.set, product: id } })) });
const welders = (y: number) => line('roof', { length: 8 }, both(WELDER, [0, y], { stand: 0.6, tool: 'weld_gun' }));

describe.skipIf(!pack)('robots of the library at a line', () => {
  it('get to all of a larger car from better places, also once they work there', async () => {
    fetchFromPack();
    const site = suvs(welders(2.5)), found = (await betterOn(site, 'station-1', shelf))!;
    expect(found).toMatchObject({ on: 'station-1', set: { stops: '2' }, gets: 1 });
    expect(found.had).toBeLessThan(0.95);
    const { plant, dispose } = await opened(eased(site, found), shelf, { behind: 0 });
    for (let i = 0; i < 60 && !plant.team.gets('station-1').length; i++) plant.advance(1);
    expect(plant.team.gets('station-1')).toEqual([{ does: 'weld', share: 1, of: 80 }]);
    dispose();
  }, 90_000);

  it('only have to load if they stand near enough to be in the way there, and are let go of again', async () => {
    fetchFromPack();
    const { x, robots: two = [], ...rest } = welders(2.5), add = (key: string, off: number) => ({ key, entry: `cad:${WELDER}`, at: { x: x + off, y: 2.5, yaw: 0 } }), { loaded } = open, came: [string, { mock: { calls: unknown[] } }][] = [];
    const spy = vi.spyOn(open, 'loaded').mockImplementation(async (...of) => {
      const all = await loaded(...of);
      came.push(...[...all].map(([key, session]) => [key, vi.spyOn(session, 'dispose')] as (typeof came)[number]));
      return all;
    });
    const found = await betterOn({ ...rest, robots: [...two, add('r3', 5), add('r4', 9)] }, 'station-1', shelf);
    expect([found!.had, came.map(([key, gone]) => [key, gone.mock.calls.length])]).toEqual([1, [['main', 1], ['r2', 1], ['r3', 1]]]);
    spy.mockRestore();
  }, 60_000);

  it('have nothing to look for where nobody has the tool for it, or nobody works', async () => {
    fetchFromPack();
    const site = line('roof', {}, both(WELDER, [0, 2.5], {}));
    expect([await betterOn(site, 'station-1', shelf), await betterOn(site, 'station-9', shelf)]).toEqual([null, null]);
  });
});
