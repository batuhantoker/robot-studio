import { describe, expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import { item, site } from '../../../../support/site/made';
import { PeopleWatch } from '../watch';

const hall = item('hall-1', 0, 0, 0, { length: 10, width: 8, height: 5 }), out = item('passer-1', 2, 2, 0, {}, [[0, 0], [6, 0]]);
const gate = (opens: string) => item('gate-1', 5, 2, 0, { stands: 'wall', width: 2, opens });

describe('a door', () => {
  it('is waited for until it is open', () => {
    const watch = new PeopleWatch(new Plant(site(item('gate-1', 4, 0, 0, { width: 3, height: 3 }), item('passer-1', 0, 0.2, 0, { stops: 3 }, [[0, 0], [8, 0]]), item('passer-2', 8, -0.3, Math.PI, { stops: 7 }, [[0, 0], [8, 0]])))).run(90);
    expect([...watch.wrong]).toEqual([]);
    expect(watch.walked).toBeGreaterThan(80);
  });

  it('that stays shut is gone round, by another one', () => {
    const watch = new PeopleWatch(new Plant(site(hall, gate('shut'), item('gate-2', 0, -4, -Math.PI / 2, { stands: 'wall', width: 2, opens: 'near' }), out))).run(60);
    expect([...watch.wrong]).toEqual([]);
    expect(watch.walked).toBeGreaterThan(45);
  });

  it('that is the only one is waited at, until it opens at last', () => {
    const plant = new Plant(site(hall, gate('shut'), out)), watch = new PeopleWatch(plant).run(25);
    expect(plant.says('passer-1')).toEqual({ state: 'blocked', text: 'Waits for Gate to open' });
    plant.refit(site(hall, gate('near'), out));
    watch.changed().run(30);
    expect([...watch.wrong]).toEqual([]);
    expect(watch.walked).toBeGreaterThan(20);
  });
});
