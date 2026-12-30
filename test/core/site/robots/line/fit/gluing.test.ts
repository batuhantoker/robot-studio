/** A robot that puts glass on cars: it leads each pane past a nozzle first, and says so where there is none. */
import { describe, expect, it, vi } from 'vitest';
import type { Good } from '@/core/site/goods';
import type { PlaceMemory } from '@/core/site/line/places/place';
import type { Fitter } from '@/core/site/robots/line/fit/fitter';
import { Ways } from '@/core/site/robots/line/ways';
import type { Plant } from '@/core/site/run/plant';
import type { Item } from '@/core/site/types';
import { runs, staffed } from '../../../../../support/site/arms';
import { chain, item } from '../../../../../support/site/made';
import { said } from '../../../../../support/site/stages/shops';

const YAW = -Math.PI / 2, BY = Math.PI / 3, LINE = chain({ x: -9, y: 0, yaw: 0 }, ['linestart-1', { what: 'painted' }], ['station-1', {}], ['lineend-1', {}]), X = LINE.find((i) => i.id === 'station-1')!.at.x;
const FOOT = { x: X + 1.4, y: 1.9, yaw: YAW }, GLUER = item('gluer-1', FOOT.x + 2.2 * Math.cos(BY), FOOT.y + 2.2 * Math.sin(BY), BY - Math.PI);
const one = (brings: string, ...more: Item[]): Plant => staffed([...LINE, item('hangers-1', FOOT.x - 2.2, FOOT.y + 1.8, YAW, { brings }), ...more], { at: FOOT, set: { on: 'station-1', from: 'hangers-1' }, arm: { big: 'cups', up: 0.6 } });

const robot = (plant: Plant) => plant.team.worker('main') as Fitter;
const says = (plant: Plant) => plant.team.says('main')!.text;
const place = (plant: Plant) => plant.memory('station-1') as PlaceMemory;
const car = (plant: Plant): Good | undefined => plant.goods.get(place(plant).rides.at(-1)?.good ?? '');
const pane = (plant: Plant) => robot(plant).held?.good;
function until(plant: Plant, is: () => boolean, most = 120): number {
  const { time } = plant;
  while (!is() && plant.time - time < most) plant.advance(1 / 60);
  return plant.time - time;
}

describe('a robot that is brought glass', () => {
  it('leads it once round past the nozzle, which gives glue all the while, and puts it on then', () => {
    const plant = one('front', GLUER), heard: string[] = [], shares: number[] = [];
    let flows = 0;
    until(plant, () => {
      if (robot(plant).gets && heard.at(-1) !== says(plant)) heard.push(says(plant));
      if (plant.says('gluer-1')!.state === 'works') flows++;
      const { begun } = pane(plant) ?? {};
      if (begun) shares.push(begun.glue!);
      return !!car(plant)?.done.includes('windscreen');
    });
    expect(heard.slice(-4)).toEqual(['Takes the windshield', 'Puts glue on the windshield', 'Brings the windshield', 'Puts the windshield on']);
    expect([flows / 60 > 14, flows / 60 < 18]).toEqual([true, true]);
    expect(shares.every((v, i) => !i || v >= shares[i - 1])).toBe(true);
    expect(Math.max(...shares)).toBeGreaterThan(0.98);
  });

  it('has the glue on it before a car comes, and not twice', () => {
    const plant = one('front', GLUER);
    until(plant, () => !!pane(plant)?.done.includes('glued'));
    const good = pane(plant)!;
    until(plant, () => says(plant).startsWith('Puts glue'), 15);
    expect([pane(plant) ?? good, good.done, good.begun]).toEqual([good, ['glued'], undefined]);
  });

  it('does all of it while a car stands there where every other way leads through where they come and go, and never says that there is none', () => {
    const { go } = Ways.prototype, plant = one('front', GLUER), heard = new Set<string>(), onItsOwn = new Set<string>();
    const shut = vi.spyOn(Ways.prototype, 'go').mockImplementation(function (this: Ways, from, to, held, stop, wanted = {}) { return wanted.out ? null : go.call(this, from, to, held, stop, wanted); });
    try {
      until(plant, () => {
        heard.add(says(plant));
        if (!place(plant).stands) onItsOwn.add(says(plant));
        // It has the glass for the second one in its hand before that comes.
        return place(plant).n === 2 && !!car(plant)?.done.includes('windscreen');
      }, 200);
    } finally {
      shut.mockRestore();
    }
    expect([car(plant)!.done.includes('windscreen'), heard.has('Puts glue on the windshield'), [...heard].filter((text) => text.startsWith('Finds')), onItsOwn.has('Puts glue on the windshield')]).toEqual([true, true, [], false]);
  });

  it('begins anew after somebody has steered it away from the nozzle, and what is on stays on', () => {
    const plant = one('front', GLUER);
    until(plant, () => (pane(plant)?.begun?.glue ?? 0) > 0.4);
    const { q } = robot(plant), by = q.map((v, i) => v + (i === 0 ? 0.2 : 0));
    runs(plant, 3, () => plant.team.leads('main', by));
    expect([pane(plant)!.begun!.glue! > 0.4, pane(plant)!.begun!.glue! < 0.45, plant.says('gluer-1')!.state]).toEqual([true, true, 'waits']);
    plant.team.leads('main', null);
    until(plant, () => !!car(plant)?.done.includes('windscreen'));
    expect(car(plant)!.done).toContain('windscreen');
  });
});

describe('without a nozzle in reach', () => {
  const FAR = { ...GLUER, at: { ...GLUER.at, y: GLUER.at.y + 3 } };

  it('it puts on the rest, and the stage says what is lacking', () => {
    const plant = one('front', FAR);
    until(plant, () => !!robot(plant).gets);
    const { some } = robot(plant).gets!;
    expect([robot(plant).gets, some > 0]).toEqual([{ all: 3, some, lacks: 'nozzle' }, true]);
    expect(said(plant)).toBe(`Only ${some} of 3 pieces get onto a car on [Station]. Glued pieces need a glue nozzle near the robot.`);
    until(plant, () => place(plant).n > 3, 200);
    expect(place(plant).n).toBeGreaterThan(3);
  });

  it('it says so itself when that is all it is brought, and has no car wait', () => {
    const plant = one('glass');
    runs(plant, 5);
    expect([says(plant), robot(plant).mate.gets]).toEqual(['Needs a glue nozzle near it', false]);
    until(plant, () => place(plant).n > 2);
    expect(place(plant).n).toBe(3);
  });

  it('it keeps the pane it has until one is there again', () => {
    const plant = one('glass', GLUER);
    until(plant, () => (pane(plant)?.begun?.glue ?? 0) > 0.2);
    const good = pane(plant), { layout: { site } } = plant;
    plant.refit({ ...site, items: site.items.filter((i) => i.id !== 'gluer-1') });
    until(plant, () => says(plant).startsWith('Needs'), 30);
    expect([says(plant), pane(plant)]).toEqual(['Needs a glue nozzle near it', good]);
    plant.refit(site);
    until(plant, () => !!car(plant)?.done.includes('windscreen'));
    expect(car(plant)!.done).toContain('windscreen');
  });
});
