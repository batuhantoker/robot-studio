import { describe, expect, it } from 'vitest';
import type { GoodId } from '@/core/site/goods';
import { ridesTo } from '@/core/site/people/hands/rides';
import type { Walker } from '@/core/site/people/walk/walker';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { chain, item, site } from '../../../../support/site/made';
import { PeopleWatch } from '../watch';

type Link = [id: string, set?: Settings];

describe('where goods get that ride on', () => {
  it.each<[string, Link[]]>([
    ['along belts and rollers', [['belt-1', { length: 2 }], ['rollers-1', { length: 2 }]]],
    ['round a curve to the left', [['belt-1', { length: 1 }], ['curve-1', { radius: 0.8 }], ['belt-2', { length: 1 }]]],
    ['round half a turn to the right', [['belt-1', { length: 1 }], ['curve-1', { turn: -180 }], ['belt-2', { length: 1 }]]],
  ])('is known a second and a half before, %s', (_, links) => {
    const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0.4 }, ['infeed-1', { every: 4 }], ...links, ['outfeed-1']), item('carrier-1', 0, 5)));
    plant.advance(12);
    let looks = 0;
    for (let i = 0; i < 20; i++) {
      const now = plant.turn('carrier-1') as Walker, ways = [...plant.goods.values()].map((g) => ({ id: g.id, way: ridesTo(now, g.on, plant.poseOf(g), 1.5) }));
      plant.advance(1.5);
      for (const { id, way } of ways) {
        const good = plant.goods.get(id), to = way[way.length - 1], at = good ? plant.poseOf(good) : to;
        expect(Math.hypot(at.x - to.x, at.y - to.y, at.z - to.z)).toBeLessThan(0.015);
        looks += good ? 1 : 0;
      }
    }
    expect(looks).toBeGreaterThan(40);
  });
});

type Line = [what: GoodId, every: number, speed: number, at: string, way: 1 | -1];

/** Two minutes of a carrier between a pallet and a line on which others ride by. */
function works([what, every, speed, at, way]: Line, does: 'takes' | 'puts'): { wrong: PeopleWatch['wrong']; moved: number; said: Set<string> } {
  const set: Settings = at.startsWith('curve') ? { speed, radius: 1, turn: -90 } : { speed, length: 4 }, load = what === 'tote' ? 'tote' : 'carton';
  const line = chain({ x: 0, y: 0, yaw: way > 0 ? 0 : Math.PI }, ['infeed-1', { every, what, speed }], ['belt-2', { length: 1, speed }], [at, set], ['outfeed-1', { speed }]);
  const { x, y } = line[2].at, pallet = item('pallet-1', x, y + 3.4, Math.PI / 2, { load: does === 'puts' ? load : 'none' });
  const plant = new Plant(site(...line, pallet, item('carrier-1', x, y + 1.9, 0, does === 'puts' ? { from: 'pallet-1', to: at } : { from: at, to: 'pallet-1' }))), had = plant.on('pallet-1').length;
  const said = new Set<string>(), { wrong } = new PeopleWatch(plant).run(120, () => said.add(plant.says('carrier-1')!.text));
  return { wrong, moved: Math.abs(plant.on('pallet-1').length - had), said };
}

describe('what they put down on a running conveyor fits in between', () => {
  it.each<[...Line, least: number]>([
    ['carton', 5, 0.3, 'belt-1', 1, 8],
    ['carton', 3, 0.8, 'belt-1', -1, 9],
    ['tote', 7, 0.2, 'belt-1', -1, 5],
    ['tote', 5, 0.8, 'rollers-1', 1, 9],
    ['carton', 3, 0.8, 'curve-1', -1, 8],
    ['box', 3, 0.4, 'curve-1', -1, 1],
  ])('a %s every %i s at %f m/s on %s', (what, every, speed, at, way, least) => {
    const { wrong, moved } = works([what, every, speed, at, way], 'puts');
    expect([...wrong]).toEqual([]);
    expect(moved).toBeGreaterThanOrEqual(least);
  });
});

describe('what rides by on a conveyor they get hold of', () => {
  it.each<Line>([
    ['carton', 5, 0.3, 'belt-1', 1],
    ['tote', 5, 0.8, 'belt-1', -1],
    ['carton', 7, 0.4, 'curve-1', -1],
    ['tote', 7, 0.8, 'curve-1', -1],
  ])('a %s every %i s at %f m/s on %s', (...line) => {
    const { wrong, moved } = works(line, 'takes');
    expect([...wrong]).toEqual([]);
    expect(moved).toBeGreaterThanOrEqual(7);
  });

  it('and they say so where it rides too close for their hands', () => {
    const { wrong, said } = works(['carton', 3, 0.2, 'curve-1', -1], 'takes');
    expect([...wrong]).toEqual([]);
    expect(said).toContain('Has too little room at Curve');
  });
});
