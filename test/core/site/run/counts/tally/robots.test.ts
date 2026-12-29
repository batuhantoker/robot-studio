/** What is counted of robots that have a job, and of pallets that take goods away. */
import { describe, expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import { docked } from '../../../../../support/site/docked';
import { chain, item, site } from '../../../../../support/site/made';
import { at } from '../../../../../support/site/stages/shops';

describe('a robot with a job there', () => {
  /** What it does is done by hand here: from the end of a belt onto a pallet that is full once two layers lie on it, and that a truck may fetch then. */
  const stacks = (isServed: boolean) => {
    const belts = chain(at(0), ['infeed-1', { what: 'carton', every: 4 }], ['belt-1', { hold: true }]), plant = new Plant({ ...site(...belts, item('pallet-1', 3, 2, 0, { load: 'none', high: 0.8 }), ...(isServed ? docked({ x: 3, y: 7, yaw: Math.PI / 2 }) : [])), robots: [{ key: 'main', at: at(3), set: { from: 'belt-1', to: 'pallet-1' } }] });
    const lays = (n: number) => {
      for (let i = 0; i < n;) {
        plant.advance(1 / 30);
        const [good] = plant.on('belt-1').filter((g) => plant.free(g)), [place] = good ? plant.places(good, 'pallet-1') : [];
        if (place && plant.take(good, null, 'main') && plant.put(good, 'pallet-1', place)) i++;
      }
    };
    return { plant, lays };
  };

  it('has passed on what it set down, and nothing calls for somebody at the things it works at', () => {
    const { plant, lays } = stacks(false);
    lays(5);
    expect([plant.tally.of('main').parts, plant.tally.of('belt-1').parts, plant.tally.hasRobot('belt-1'), plant.tally.runs]).toEqual([5, 5, false, true]);
    expect([plant.tally.went, plant.tally.onTheWay.length]).toEqual([0, plant.goods.size]);
  });

  it('brings goods out where a truck fetches the pallet, each counted once', () => {
    const { plant, lays } = stacks(true);
    lays(5);
    expect([plant.tally.went, plant.on('pallet-1').length, plant.tally.of('pallet-1').parts]).toEqual([5, 5, 5]);
    lays(8);
    const { came, went, onTheWay } = plant.tally;
    expect([went, plant.on('pallet-1').length]).toEqual([13, 5]);
    expect(came).toBe(went + onTheWay.length);
    expect(plant.tally.rate).toBeGreaterThan(300);
  });

  it('is counted from its job on, and no longer without one', () => {
    const { plant, lays } = stacks(false);
    lays(2);
    plant.refit({ ...plant.layout.site, robots: [{ key: 'main', at: at(3) }] });
    expect(plant.tally.of('main').parts).toBe(0);
  });
});
