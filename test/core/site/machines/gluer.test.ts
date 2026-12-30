/** A nozzle that robots lead glass past: glue comes while one asks for it, right at its tip. */
import { expect, it } from 'vitest';
import { gluer } from '@/core/site/machines/gluer';
import { Plant } from '@/core/site/run/plant';
import { item, site } from '../../../support/site/made';

it('gives glue for as long as a robot asks for it', () => {
  const plant = new Plant(site(item('gluer-1', 1, 2))), says = () => plant.says('gluer-1');
  expect(says()).toEqual({ state: 'waits', text: 'Waits for a robot with a piece to glue' });
  for (let i = 0; i < 60; i++) {
    plant.tell('gluer-1', 'glue');
    plant.advance(1 / 60);
    expect(says()).toEqual({ state: 'works', text: 'Glue comes' });
  }
  plant.advance(0.2);
  expect(says()!.state).toBe('waits');
  plant.tell('gluer-1', 'next');
  plant.advance(1 / 60);
  expect(says()!.state).toBe('waits');
});

it.each([1, 1.6, 2])('has nothing of itself past the tip of its nozzle, %s m up', (height) => {
  const it = { set: { height }, path: [], gaps: [] }, [x, y, z] = gluer.glues!(it), solids = gluer.solids(it);
  expect(Math.max(...solids.map(({ at, size }) => at.x + size[0] / 2))).toBeCloseTo(x, 9);
  const tip = solids.filter(({ at, size }) => at.x + size[0] / 2 > x - 0.01);
  expect(tip.map(({ part, at, size }) => [part, at.y, at.z + size[2] / 2])).toEqual([['nozzle', y, expect.closeTo(z, 9)]]);
  expect(tip[0].size[1]).toBeLessThan(0.02);
});
