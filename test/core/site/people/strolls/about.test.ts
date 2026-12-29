import { describe, expect, it } from 'vitest';
import { out } from '@/core/site/frames';
import { standsOf } from '@/core/site/people/jobs/stands';
import type { PasserMemory } from '@/core/site/people/strolls/stroller';
import { isInside } from '@/core/site/people/walk/cells';
import { Plant } from '@/core/site/run/plant';
import type { Item, Path, Spot } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';
import { PeopleWatch, memoryOf } from '../watch';

const Q = Math.PI / 2, ABOUT = { walks: 'about' };
const HALL = item('hall-1', 0, 0, 0, { length: 13, width: 9 });
const THINGS = [item('belt-1', 0, 2.5, 0, { length: 3 }), item('bench-1', -5, 0), item('shelf-1', 5.3, 0, Math.PI), item('rack-1', 3, -3.4, Q), item('pallet-1', -2, -2.8), item('press-1', -4, 3.2, -Q)];
const RING: Path = [[1, -1], [1, 3], [5, 3], [5, -1]];
/** A robot in the middle of a cell with a way in on one side. */
const CELL = [item('fence-1', 0, 0, 0, { door: 'none' }, RING), item('curtain-1', 3, -1, -Q, { width: 3.8 })], ROBOT = [{ id: 'main', x: 3, y: 1, r: 0.5 }];

const whereIs = (plant: Plant, id: string): Spot => out(plant.layout.items.get(id)!.item.at, memoryOf(plant, id).at);

/** Where they went and what they said, each time it was something else. */
function stroll(items: Item[], seconds: number, robots: Plant['robots'] = [], who = 'passer-1') {
  const plant = new Plant(site(...items)), said: string[] = [], places: Spot[] = [], stops: Spot[] = [], watches: Spot[] = [];
  plant.robots = robots;
  const watch = new PeopleWatch(plant).run(seconds, () => {
    const { text } = plant.says(who)!, at = whereIs(plant, who);
    if (said.at(-1) !== text) said.push(text);
    places.push(at);
    if ((plant.memory(who) as PasserMemory).stay > 0) stops.push(at);
    if (text === 'Watches the robot') watches.push(at);
  });
  const wide = (k: 'x' | 'y') => Math.max(...places.map((p) => p[k])) - Math.min(...places.map((p) => p[k]));
  return { plant, watch, said, places, stops, watches, wide, looks: said.filter((s) => /^(Looks at|Watches)/.test(s)) };
}

describe('somebody who walks about', () => {
  it('goes from thing to thing all over the hall, and has a look at each', () => {
    const { watch, wide, looks } = stroll([HALL, ...THINGS, item('passer-1', 0, 0, 0, ABOUT)], 240);
    expect([...watch.wrong]).toEqual([]);
    expect([wide('x') > 6, wide('y') > 3.5, watch.walked > 70, watch.longest < 3], `${wide('x')} ${wide('y')} ${watch.walked} ${watch.longest}`).toEqual([true, true, true, true]);
    expect(new Set(looks).size).toBe(THINGS.length);
    // What they have just seen they don't look at again before they have been to others.
    expect(looks.every((s, i) => !looks.slice(Math.max(0, i - 3), i).includes(s)), looks.join(', ')).toBe(true);
  });

  it('looks at things for as long as it is told, more or less', () => {
    const plant = new Plant(site(HALL, ...THINGS, item('passer-1', 0, 0, 0, { ...ABOUT, stays: 10 }))), stays: number[] = [];
    let was = 0;
    for (let i = 0; i < 300 * 30; i++) {
      plant.advance(1 / 30);
      const { stay, sees } = plant.memory('passer-1') as PasserMemory;
      if (stay > was && sees) stays.push(stay);
      was = stay;
    }
    expect(stays.length).toBeGreaterThan(8);
    expect([Math.min(...stays) >= 5.9, Math.max(...stays) <= 14.1, new Set(stays.map(Math.round)).size > 3]).toEqual([true, true, true]);
  });

  it('watches a robot from outside its cell, and stays out of there', () => {
    const { plant, watch, places, watches } = stroll([HALL, ...CELL, item('bench-1', -4, 0), item('passer-1', -2, -3, 0, ABOUT)], 240, ROBOT);
    expect([...watch.wrong]).toEqual([]);
    expect(watches.length).toBeGreaterThan(30);
    // As near as they get to it.
    expect(Math.max(...watches.map((p) => Math.hypot(p.x - 3, p.y - 1)))).toBeLessThan(3.3);
    expect(places.filter((p) => isInside(plant.layout, p) || (p.x > 1 && p.x < 5 && p.y > -1 && p.y < 3))).toEqual([]);
    expect(Math.min(...places.map((p) => Math.hypot(p.x - 3, p.y - 1)))).toBeGreaterThan(2);
  });

  it('never sets out for what is fenced in without a way in, and watches a robot in there from outside', () => {
    const wide: Path = [[-3.4, -3.4], [3.4, -3.4], [3.4, 3.4], [-3.4, 3.4], [-3.4, -3.4]], fails = new Set<number>();
    const plant = new Plant(site(item('hall-1', 0, 0, 0, { length: 14, width: 12 }), item('fence-1', 0, 0, 0, { door: 'none' }, wide), item('bench-1', 1.6, 1.6, Math.PI), item('bench-2', -1.6, -1.6), item('shelf-1', -6.5, 0), item('passer-1', -5, -4, 0, ABOUT))), said = new Set<string>();
    plant.robots = [{ id: 'main', x: 0, y: 0, r: 0.5 }];
    const watch = new PeopleWatch(plant).run(180, () => {
      fails.add((plant.memory('passer-1') as PasserMemory).fails);
      said.add(plant.says('passer-1')!.text);
    });
    expect([...watch.wrong]).toEqual([]);
    expect([...fails]).toEqual([0]);
    expect([...said].filter((text) => /at|Watches/.test(text)).sort()).toEqual(['Looks at Shelf', 'Watches the robot']);
  });

  it('gets out of a cell it has been put into, and doesn’t come back', () => {
    const { places } = stroll([HALL, ...CELL, item('passer-1', 4.4, 2.4, 0, ABOUT)], 120, ROBOT), isIn = ({ x, y }: Spot) => x > 1 && x < 5 && y > -1 && y < 3;
    expect(isIn(places[0])).toBe(true);
    expect(places.slice(20 * 30).some(isIn)).toBe(false);
  });

  it('keeps off the places where others work', () => {
    const works = [item('bench-1', -4, 0), item('bench-2', 4, 0), item('operator-1', -3, 0, 0, { at: 'bench-1' }), item('operator-2', 3, 0, 0, { at: 'bench-2' })];
    const { plant, watch, stops } = stroll([HALL, ...works, item('passer-1', 0, 3, 0, ABOUT)], 180), stands = ['bench-1', 'bench-2'].flatMap((id) => standsOf(plant.layout.items.get(id)!));
    expect([...watch.wrong]).toEqual([]);
    expect(Math.min(...stops.flatMap((p) => stands.map((s) => Math.hypot(p.x - s.x, p.y - s.y))))).toBeGreaterThan(1.1);
  });

  it('walks about near where it was put on a stage with nothing on it', () => {
    const { watch, places, said } = stroll([item('passer-1', 3, -2, 1, ABOUT)], 120);
    expect([...watch.wrong]).toEqual([]);
    expect(watch.walked).toBeGreaterThan(60);
    expect(Math.max(...places.map((p) => Math.hypot(p.x - 3, p.y + 2)))).toBeLessThan(8);
    expect(new Set(said)).toEqual(new Set(['Walks about', 'Looks round']));
  });

  it('says so where it gets nowhere', () => {
    const pen = (r: number): Path => [[-r, -r], [r, -r], [r, r], [-r, r], [-r, -r]], shut = (r: number) => stroll([item('fence-1', 0, 0, 0, { door: 'none' }, pen(r)), item('bench-1', 5, 0), item('passer-1', 0, 0, 0, ABOUT)], 40);
    expect(shut(0.6).said.at(-1)).toBe('Can’t get anywhere from here');
    const { said, places } = shut(2);
    expect(said).not.toContain('Can’t get anywhere from here');
    expect(Math.max(...places.flatMap((p) => [Math.abs(p.x), Math.abs(p.y)]))).toBeLessThan(2);
  });

  it('has a way of its own, the same each time', () => {
    const items = [HALL, ...THINGS, item('passer-1', 0, 0, 0, ABOUT), item('passer-2', 0.8, 0, 0, ABOUT)], [one, again, other] = [stroll(items, 90), stroll(items, 90), stroll(items, 90, [], 'passer-2')];
    expect(one.said).toEqual(again.said);
    expect(one.said).not.toEqual(other.said);
  });
});
