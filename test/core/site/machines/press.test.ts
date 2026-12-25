import { describe, expect, it } from 'vitest';
import type { Good } from '@/core/site/goods';
import type { Solid } from '@/core/site/kind';
import { kindOf, made } from '@/core/site/kinds';
import type { PressMemory } from '@/core/site/machines/press';
import { LIGHT, NEST } from '@/core/site/machines/press/size';
import { LEAST, MEETS } from '@/core/site/machines/press/stroke';
import { out, upon } from '@/core/site/frames';
import { letGo, take } from '@/core/site/run/hands';
import { Plant } from '@/core/site/run/plant';
import { overlap } from '@/core/site/solids';
import type { Settings } from '@/core/site/types';
import { item, site } from '../../../support/site/made';
import { inHands, moment, until } from '../../../support/site/stages/in-line';
import { Watch } from '../../../support/site/watch';

const ID = 'press-1', AT = { x: 1, y: -2, yaw: 0.7 }, FRAME = 1 / 60;
const siteWith = (set: Settings = {}) => site(item(ID, AT.x, AT.y, AT.yaw, set)), start = (set?: Settings) => new Plant(siteWith(set));
const memory = (plant: Plant) => plant.memory(ID) as PressMemory, says = (plant: Plant) => plant.says(ID)!.text;
const isDone = (plant: Plant) => memory(plant).has === 'done' && memory(plant).t === 0;
/** On the stage, a place given as the press sees it. */
const before = (x: number, y = 0, z = 0) => out(AT, upon(z, x, y));

function load(plant: Plant): Good {
  const good = inHands(plant, 'blank', before(1.5));
  if (!plant.put(good, ID, plant.places(good, ID)[0])) throw new Error('the block does not go in');
  return good;
}

describe('a press', () => {
  it('waits until the hands are out, presses the block, and has it ready after the time that is set', () => {
    for (const cycle of [LEAST, 20, 45]) {
      const plant = start({ cycle }), good = load(plant), lies = plant.poseOf(good), from = plant.time;
      expect(says(plant)).toBe('Starts in 3 s');
      until(plant, () => memory(plant).runs);
      expect(plant.time - from).toBeCloseTo(3, 1);
      until(plant, () => memory(plant).t > MEETS - 0.05);
      expect([good.done, says(plant)]).toEqual([[], `Pressing, ${Math.ceil(cycle - memory(plant).t)} s left`]);
      until(plant, () => isDone(plant));
      expect(plant.time - from).toBeCloseTo(3 + cycle, 0);
      expect([good.done, plant.poseOf(good), says(plant)]).toEqual([['pressed'], lies, 'Done, waits to be emptied']);
    }
  });

  it('takes a block and lets it go only with the ram up', () => {
    const plant = start(), good = load(plant), other = inHands(plant, 'blank', before(1.5));
    while (!isDone(plant)) {
      if (memory(plant).runs) expect([plant.free(good), plant.take(good, null), plant.places(other, ID)]).toEqual([false, false, []]);
      plant.advance(FRAME);
    }
    // It lies in the way of the next one until someone takes it.
    expect([plant.places(other, ID), plant.take(good, null)]).toEqual([[], true]);
    expect(plant.put(other, ID, plant.places(other, ID)[0])).toBe(true);
  });

  it('is loaded and emptied by a robot too', () => {
    const plant = start(), good = inHands(plant, 'blank', before(1.5));
    expect([take(plant, good, 'arm'), good.by]).toEqual([true, 'arm']);
    const [at] = plant.places(good, ID), near = { ...at, x: at.x + 0.004, z: at.z + 0.004 };
    expect([letGo(plant, good, { ...at, x: at.x + 0.06 }), good.by, letGo(plant, good, near), good.on]).toEqual([false, 'arm', true, ID]);
    expect(plant.poseOf(good).x).toBeCloseTo(at.x, 9);
    until(plant, () => isDone(plant));
    expect([take(plant, good, 'arm'), good.done, letGo(plant, good, at)]).toEqual([true, ['pressed'], false]);
  });

  it('takes only blocks that nothing has been done to but a look', () => {
    const plant = start();
    for (const what of ['carton', 'box', 'tote', 'bar'] as const) expect(plant.places(inHands(plant, what, before(1.5)), ID)).toEqual([]);
    for (const done of ['pressed', 'milled', 'begun']) expect(plant.places(inHands(plant, 'blank', before(1.5), [done]), ID)).toEqual([]);
    // Either way round.
    expect(plant.places(inHands(plant, 'blank', before(1.5), ['checked']), ID)).toHaveLength(2);
  });

  it('does not close on anyone: it stops while something is in the light, and goes on by itself', () => {
    const plant = start(), who = { id: 'person-1', ...before(LIGHT.x + 0.1), r: 0.27 }, away = { ...who, ...before(1.2) };
    plant.robots = [who];
    const good = load(plant);
    plant.advance(20);
    expect([says(plant), memory(plant).t]).toEqual(['Waits until the light is clear', 0]);
    plant.robots = [away];
    until(plant, () => memory(plant).t > 4, 8);
    plant.robots = [who];
    plant.advance(10);
    const { t } = memory(plant);
    expect([t < 4.1, plant.says(ID)]).toEqual([true, { state: 'blocked', text: 'Stopped, something is in the light' }]);
    plant.robots = [];
    plant.advance(1);
    expect([says(plant), memory(plant).t]).toEqual(['Goes on in 2 s', t]);
    // A block in someone's hand is seen as well.
    const held = inHands(plant, 'blank', before(LIGHT.x, 0.1, 1));
    plant.advance(5);
    expect(memory(plant)).toMatchObject({ t, crossed: true });
    held.at = before(1.5, 0, 1);
    until(plant, () => isDone(plant), 24);
    expect(good.done).toEqual(['pressed']);
  });

  it('opens although something is in the light', () => {
    const plant = start(), good = load(plant);
    until(plant, () => memory(plant).t > 14);
    plant.robots = [{ id: 'person-1', ...before(LIGHT.x), r: 0.27 }];
    until(plant, () => isDone(plant), 7);
    expect(plant.free(good)).toBe(true);
  });

  it('stops and starts when it is told', () => {
    const plant = start({ auto: false }), good = load(plant);
    plant.advance(10);
    expect([says(plant), plant.orders(ID)]).toEqual(['Waits to be started', [{ id: 'start', label: 'Start' }]]);
    plant.tell(ID, 'stop');
    plant.tell(ID, 'start');
    until(plant, () => memory(plant).t > 3);
    expect(plant.orders(ID)).toEqual([{ id: 'stop', label: 'Stop' }]);
    plant.tell(ID, 'stop');
    const { t } = memory(plant);
    plant.advance(30);
    expect([memory(plant).t, plant.says(ID), plant.free(good)]).toEqual([t, { state: 'off', text: 'Stopped, 17 s left' }, false]);
    plant.tell(ID, 'start');
    until(plant, () => isDone(plant), 18);
    expect(plant.orders(ID)).toEqual([]);
  });

  it('ends what it has begun as it began it when its settings change, and starts anew when its block is gone', () => {
    const plant = start(), good = load(plant);
    until(plant, () => memory(plant).t > 5);
    plant.refit(siteWith({ cycle: 60, auto: false }));
    expect([memory(plant).cycle, good.on]).toEqual([20, ID]);
    until(plant, () => isDone(plant), 16);
    plant.drop(good);
    plant.advance(1);
    expect(memory(plant)).toMatchObject({ has: '', t: 0, cycle: 60 });
    expect(says(plant)).toBe('Waits for a metal block');
  });

  it('works for 20 minutes with someone who loads it, twice the same way', () => {
    const run = () => {
      const plant = start({ cycle: LEAST }), watch = new Watch(plant, ['nothing']);
      let made_ = 0;
      while (plant.time < 1200) {
        const good = load(plant);
        while (!isDone(plant)) watch.run(0.25);
        watch.run(2);
        expect([plant.take(good, null), good.done]).toEqual([true, ['pressed']]);
        watch.changed();
        plant.drop(good);
        watch.changed().run(2);
        made_++;
      }
      expect([...watch.wrong]).toEqual([]);
      return [made_, moment(plant)];
    };
    const [first, again] = [run(), run()];
    expect(first).toEqual(again);
    expect(first[0]).toBe(Math.ceil(1200 / (3 + LEAST + 4)));
  });

  it('moves only its ram, which meets nothing but the block it presses', () => {
    const plant = start(), good = load(plant), kind = kindOf('press')!, it_ = made(kind, siteWith().items[0]);
    const now = () => kind.solids(it_, memory(plant)) as Solid[], first = now(), still = first.filter((s) => !s.moves);
    const block: Solid = { part: 'block', shape: 'box', at: upon(NEST, good.at.x, good.at.y), size: [...good.size] };
    while (!isDone(plant)) {
      const all = now();
      expect(all.map((s) => [s.part, s.size, s.moves, s.moves ? 0 : s.at])).toEqual(first.map((s) => [s.part, s.size, s.moves, s.moves ? 0 : s.at]));
      for (const m of all.filter((s) => s.moves)) for (const s of still) if (s.part !== 'head') expect([m.part, s.part, overlap(m, s) < 1e-6]).toEqual([m.part, s.part, true]);
      // The upper tool is hollow: it closes over the block.
      for (const s of all) if (s.part !== 'upper tool') expect([s.part, overlap(s, block) < 1e-6]).toEqual([s.part, true]);
      plant.advance(0.1);
    }
  });
});
