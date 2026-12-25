/** What holds for every machine that is loaded through its door, as long as nobody interrupts it. */
import { describe, expect, it } from 'vitest';
import type { Good } from '@/core/site/goods';
import type { Solid } from '@/core/site/kind';
import { PAUSE } from '@/core/site/machines/cnc/tended';
import { boxOf } from '@/core/site/run/lay';
import { overlap } from '@/core/site/solids';
import type { Pose } from '@/core/site/types';
import { FRAME, MACHINES, Tending, isDone } from '../../../../support/site/stages/tended';
import { Watch } from '../../../../support/site/watch';

/** A part as it lies in the machine: a bar in a chuck is on its side. */
const lying = (good: Good, at: Pose): Solid => {
  const [l, w, h] = good.size;
  return at.roll ? { part: 'good', shape: 'box', at: { x: at.x, y: at.y + h / 2, z: at.z - w / 2, yaw: 0 }, size: [l, h, w] } : boxOf(good, at);
};

describe.each(MACHINES)('$id $set', (machine) => {
  const { id, what, mark, doing, coarse, pocket } = machine, t = new Tending(machine);

  it('takes a part, shuts its door, works for as long as it is set, and offers the part', () => {
    const plant = t.plantWith({ cycle: 60 });
    expect(plant.says(id)?.state).toBe('waits');
    const good = t.load(plant), slides = t.until(plant, (m) => m.at === 'shuts');
    expect(slides).toBeCloseTo(PAUSE, 1);
    const door = t.until(plant, (m) => m.at === 'works');
    expect(door).toBeGreaterThan(0.5);
    expect(t.says(plant)).toBe(`${doing}, 60 s left`);
    expect(t.until(plant, (m) => m.at !== 'works')).toBeCloseTo(60, 1);
    expect(good.done).toEqual([mark]);
    expect(plant.free(good)).toBe(false);
    expect(t.until(plant, (m) => m.at === 'open')).toBeCloseTo(door, 1);
    expect(plant.says(id)).toEqual({ state: 'blocked', text: 'Done, waits to be emptied' });
    expect(plant.take(good, null)).toBe(true);
    plant.advance(FRAME);
    expect(plant.says(id)?.state).toBe('waits');
  });

  it('counts down in words that fit, and never up', () => {
    const plant = t.plantWith({ cycle: 30 });
    t.load(plant);
    let last = Infinity;
    t.until(plant, (m) => {
      const text = t.says(plant), left = /, (\d+) s left$/.exec(text);
      expect(text.length).toBeLessThanOrEqual(48);
      if (left) {
        expect(+left[1]).toBeLessThanOrEqual(last);
        last = +left[1];
      }
      return isDone(m);
    });
    expect(last).toBe(1);
  });

  it('has nothing stand in anything else, the door least of all, at any moment', () => {
    const plant = t.plantWith({ cycle: 30 }), good = t.load(plant), { it: made, placed: { kind } } = plant.turn(id)!, wrong = new Set<string>();
    t.until(plant, (m) => {
      const solids = kind.solids(made, m), doors = solids.filter((s) => s.part === 'door');
      for (const door of doors) for (const s of solids) if (s !== door && s.part !== pocket && overlap(door, s) > 1e-6) wrong.add(`door in ${s.part} with the door at ${m.door.toFixed(2)}`);
      for (const s of solids) if (!coarse.includes(s.part) && overlap(lying(good, good.at), s) > 1e-6) wrong.add(`part in ${s.part} on line ${m.line.toFixed(1)}`);
      return isDone(m);
    });
    expect([...wrong]).toEqual([]);
  });

  it('keeps hold of its part without a jump, over and over', () => {
    const plant = t.plantWith({ cycle: 30 });
    for (let k = 0; k < 2; k++) {
      const good = t.load(plant), watch = new Watch(plant);
      for (let n = 0; n < 700 && !isDone(t.memory(plant)); n++) watch.run(0.1, FRAME);
      expect([...watch.wrong]).toEqual([]);
      expect(plant.take(good, null)).toBe(true);
      good.at = { x: 20 + k, y: 0, z: 0, yaw: 0 };
      watch.changed().run(2);
      expect([...watch.wrong]).toEqual([]);
    }
  });

  it('takes no part that is done, and nothing that it can not work on', () => {
    const plant = t.plantWith({ cycle: 30 }), good = t.load(plant);
    t.until(plant, isDone);
    const at = plant.poseOf(good);
    plant.take(good, null);
    plant.advance(FRAME);
    expect([plant.places(good, id), plant.put(good, id, at)]).toEqual([[], false]);
    for (const as of (['carton', 'box', 'tote', 'blank', 'bar'] as const).filter((g) => g !== what)) {
      const wrong = t.bring(plant, as);
      expect([as, plant.places(wrong, id), plant.put(wrong, id, at)]).toEqual([as, [], false]);
    }
    expect(plant.places(t.bring(plant), id).length).toBeGreaterThan(0);
  });

  it('comes out the same at any frame rate', () => {
    const [fast, slow] = [1 / 144, 1 / 5].map((frame) => {
      const plant = t.plantWith({ cycle: 30 }), good = t.load(plant);
      for (let time = 0; time < 20 - 1e-9; time += frame) plant.advance(frame);
      return [t.memory(plant).line, good.at.x, good.at.y];
    });
    fast.forEach((v, i) => expect(Math.abs(v - slow[i])).toBeLessThan(i ? 0.02 : 1));
  });
});
