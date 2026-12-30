/** What robots run into on a stage that isn’t shown. */
import { afterAll, describe, expect, it } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { opened } from '@/app/site/trial/open';
import { Touches } from '@/app/site/trial/touches';
import type { Rides } from '@/core/site/line/places/rides';
import { fetchFromPack, pack, robots } from '../../../support/pack';
import { both, line } from '../../../support/site/car/line';

describe.skipIf(!pack)('a robot at a line that somebody leads', async () => {
  if (!pack) return;
  fetchFromPack();
  const { x: _, ...at } = line('roof', {}, both('armor-fanuc-r2000ic-165f', [0, 2.5], { tool: 'weld_gun', stand: 0.6 }).slice(0, 1)), { plant, crew, dispose } = await opened(at, { robots } as Catalog, { behind: 0 }), touches = new Touches(plant, crew);
  afterAll(() => { touches.dispose(); dispose(); });
  const place = () => plant.memory('station-1') as Rides;
  const goes = (is: () => boolean) => { for (let i = 0; i < 60 * 60 && !is(); i++) plant.advance(1 / 60); };

  it('is told with the car that it is led into, since when, and once', () => {
    goes(() => place().stands);
    touches.look();
    expect(touches.all).toEqual([]);
    // Bent far over the roof and down.
    const { time } = plant, over = [0, 1.1, -0.2, 0, 0, 0];
    for (let i = 0; i < 3; i++) {
      plant.team.leads('main', over);
      plant.advance(1 / 60);
      touches.look();
    }
    expect(touches.all.filter((t) => t.touches === 'a car')).toEqual([{ robot: 'main', part: 'arm', touches: 'a car', at: expect.closeTo(time + 1 / 60, 6) }]);
  });
});
