/** What anyone can do to a machine in the middle of its work: every one that is loaded through its door bears it. */
import { describe, expect, it } from 'vitest';
import type { Settings } from '@/core/site/types';
import { FRAME, MACHINES, Tending, isDone } from '../../../../support/site/stages/tended';

describe.each(MACHINES)('$id $set', (machine) => {
  const { id, mark } = machine, t = new Tending(machine);

  it('gives and takes nothing through a door that is not open', () => {
    const plant = t.plantWith({ cycle: 30 }), good = t.load(plant), other = t.bring(plant), at = plant.poseOf(good);
    t.until(plant, (m) => {
      if (m.at !== 'open') expect([m.at, plant.free(good), plant.take(good, null), plant.places(other, id), plant.put(other, id, at)]).toEqual([m.at, false, false, [], false]);
      return isDone(m);
    });
    // Nor does it take a second one while the first still lies there.
    expect(plant.places(other, id)).toEqual([]);
  });

  it('starts over in the middle', () => {
    const plant = t.plantWith(), fresh = JSON.stringify(t.plantWith().memory(id));
    t.load(plant);
    t.until(plant, (m) => m.at === 'works' && m.line > 20);
    plant.restart();
    expect([JSON.stringify(t.memory(plant)), plant.goods.size]).toEqual([fresh, 0]);
    plant.advance(FRAME);
    t.load(plant);
    t.until(plant, isDone);
  });

  it('goes on from where it was when its settings change in the middle', () => {
    const plant = t.plantWith({ cycle: 60 }), good = t.load(plant), change = (more: Settings) => plant.refit(t.siteWith(more));
    t.until(plant, (m) => m.at === 'works' && m.line > 20);
    const { line } = t.memory(plant), left = +/(\d+) s/.exec(t.says(plant))![1];
    change({ cycle: 120, auto: false });
    expect([t.memory(plant).line, t.memory(plant).at, good.on]).toEqual([line, 'works', id]);
    expect(+/(\d+) s/.exec(t.says(plant))![1]).toBeGreaterThan(left * 1.4);
    change({ cycle: 30, size: 'large' });
    const lies = plant.poseOf(good);
    plant.advance(FRAME);
    expect(Math.hypot(plant.poseOf(good).x - lies.x, plant.poseOf(good).y - lies.y)).toBeLessThan(0.02);
    change({ cycle: 30, size: 'small' });
    t.until(plant, isDone, 40);
    expect(good.done).toEqual([mark]);
  });

  it('stops when told, keeps what it has begun, and goes on from there', () => {
    const plant = t.plantWith({ cycle: 60 }), good = t.load(plant);
    t.until(plant, (m) => m.has === 'begun' && m.line > 12);
    expect(plant.orders(id)).toEqual([{ id: 'stop', label: 'Stop' }]);
    plant.tell(id, 'stop');
    t.until(plant, (m) => m.at === 'open', 8);
    const { line } = t.memory(plant);
    expect([plant.says(id)?.state, plant.free(good)]).toEqual(['off', false]);
    plant.advance(20);
    expect([t.memory(plant).at, t.memory(plant).line]).toEqual(['open', line]);
    expect(plant.orders(id)).toEqual([{ id: 'start', label: 'Start' }]);
    plant.tell(id, 'start');
    t.until(plant, (m) => m.at === 'works' && m.back === 0);
    expect(t.memory(plant).line).toBeCloseTo(line, 1);
    t.until(plant, isDone, 65);
    expect(good.done).toEqual([mark]);
  });

  it('can be told to stop at any moment, and always opens its door', () => {
    const plant = t.plantWith({ cycle: 30 });
    let good = t.load(plant);
    for (let time = 0.4; time < 36; time += 1.7) {
      plant.restart();
      good = t.load(plant);
      plant.advance(time);
      const { at } = t.memory(plant);
      plant.tell(id, 'stop');
      t.until(plant, (m) => m.at === 'open', at === 'open' ? 1 : 9);
      expect([time, plant.free(good)]).toEqual([time, !good.done.includes('begun')]);
    }
  });

  it('waits to be told when it does not start by itself', () => {
    const plant = t.plantWith({ auto: false });
    t.load(plant);
    plant.advance(30);
    expect([t.says(plant), t.memory(plant).door]).toEqual(['Waits to be started', 1]);
    plant.tell(id, 'nonsense');
    plant.tell(id, 'stop');
    plant.tell(id, 'start');
    t.until(plant, (m) => m.at === 'works', 2);
  });

  it('opens and starts anew when its part is gone in the middle', () => {
    const plant = t.plantWith(), good = t.load(plant);
    t.until(plant, (m) => m.at === 'works' && m.line > 20);
    plant.drop(good);
    t.until(plant, (m) => m.at === 'open', 3);
    expect(t.memory(plant)).toMatchObject({ has: '', line: 0, back: 0 });
    t.load(plant);
  });
});
