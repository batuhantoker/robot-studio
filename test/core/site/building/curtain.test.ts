import { describe, expect, it, vi } from 'vitest';
import type { CurtainMemory } from '@/core/site/building/curtain';
import { upon } from '@/core/site/frames';
import { Plant } from '@/core/site/run/plant';
import { covers, overlap } from '@/core/site/solids';
import type { Settings } from '@/core/site/types';
import { item, site } from '../../../support/site/made';

vi.mock('@/core/site/people/all', async () => ({ PEOPLE: [(await import('../../../support/site/stages/walker')).walker] }));

const curtain = (set: Settings = {}, yaw = 0) => item('curtain-1', 0, 0, yaw, set);
const says = (plant: Plant) => (plant.advance(1 / 60), plant.says('curtain-1')!);
const reach = (plant: Plant) => (plant.memory('curtain-1') as CurtainMemory).reach;

/** What it says on the way, each once. */
function run(plant: Plant, seconds: number): string[] {
  const said: string[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    const { text } = says(plant);
    if (text !== said.at(-1)) said.push(text);
  }
  return said;
}

describe('a light curtain', () => {
  it('sees someone go through, whichever way it stands, and counts them', () => {
    for (const yaw of [0, 1.1, Math.PI]) {
      const plant = new Plant(site(curtain({}, yaw), item('walker-1', -2 * Math.cos(yaw), -2 * Math.sin(yaw), yaw), item('walker-2', 4 * Math.cos(yaw), 4 * Math.sin(yaw), yaw + Math.PI)));
      expect(run(plant, 8)).toEqual(['Clear', 'Walker is in the light', 'Clear, crossed once', 'Walker is in the light', 'Clear, crossed 2 times']);
    }
  });

  it('doesn\'t see who passes beside it, and is blocked while someone is in it', () => {
    const beside = new Plant(site(curtain({ width: 1.2 }), item('walker-1', -2, 1.1), item('walker-2', 0.4, -3, Math.PI / 2)));
    expect(run(beside, 6)).toEqual(['Clear']);
    const plant = new Plant(site(curtain()));
    plant.robots = [{ id: 'dog', x: 0.1, y: 0, r: 0.3 }];
    expect(says(plant)).toEqual({ state: 'blocked', text: 'A robot is in the light' });
    plant.robots = [...plant.robots, { id: 'dog-2', x: 0, y: 0.6, r: 0.1 }];
    expect(says(plant)).toEqual({ state: 'blocked', text: '2 are in the light' });
  });

  it('has light as far as each beam gets from the post on the right', () => {
    const plant = new Plant(site(curtain({ width: 2, height: '2.011' }))), all = (far: number) => reach(plant).every((r) => Math.abs(r - far) < 1e-9);
    says(plant);
    expect(all(2)).toBe(true);
    for (const y of [-0.5, 0.4]) {
      plant.robots = [{ id: 'dog', x: 0, y, r: 0.3 }];
      says(plant);
      expect(all(1 + y - 0.3)).toBe(true);
    }
    plant.robots = [];
    plant.refit(site(curtain({ width: 3, height: '2.011' })));
    expect(all(3)).toBe(true);
    // Its beams are 5 cm apart from 0.2 m up, so the first 15 are lower than 0.95 m: those over a bench get to the other post.
    plant.refit(site(curtain({ width: 3, height: '2.011' }), item('bench-1')));
    says(plant);
    expect([Math.min(...reach(plant).slice(0, 15)) < 1.2, reach(plant).slice(15).every((r) => r === 3)]).toEqual([true, true]);
  });

  it('sees goods on a belt that runs through above it, but not the belt', () => {
    const plant = (low: number) => new Plant(site(curtain({ low }), item('infeed-1', -1.45, 0, 0, { every: 6 }), item('belt-1')));
    expect(run(plant(0.9), 7)).toEqual(['Clear', 'Carton is in the light', 'Clear, crossed once']);
    expect(run(plant(0.2), 7)[0]).toBe('Belt is in the light');
  });

  it('sees what lies on the bare floor, and what a robot holds into it from afar', () => {
    const plant = new Plant(site(curtain({}, 0.7))), good = plant.make('carton', 'curtain-1', upon(0)), there = (by: string | null, x: number) => (plant.move(good, null, by), (good.at = upon(0.5, x)), says(plant).text);
    plant.robots = [{ id: 'main', x: -6, y: 0, r: 0.3 }];
    expect([there(null, 0.1), there(null, 1.5), there('main', 0.1), there('main', 1.5)]).toEqual(['Carton is in the light', 'Clear, crossed once', 'Carton is in the light', 'Clear, crossed 2 times']);
  });

  it('sees what someone carries before them, and counts it with them', () => {
    const plant = new Plant(site(curtain(), item('walker-1', -1.5))), good = plant.make('carton', 'walker-1', upon(1, 0.4)), said: string[] = [];
    for (let i = 0; i < 200; i++) {
      good.at = upon(1, (plant.memory('walker-1') as { x: number }).x + 0.4);
      const { text } = says(plant);
      if (text !== said.at(-1)) said.push(text);
    }
    expect(said).toEqual(['Clear', 'Carton is in the light', 'Walker is in the light', 'Clear, crossed once']);
  });

  it('opens a fence it stands in, for people to walk through or only round what is on a belt', () => {
    const cell = (set: Settings, at = 0) => new Plant(site(item('fence-1', at, 0, 0, { door: 'none' }, [[0, -3], [0, 3]]), curtain(set), item('walker-1', -2)));
    const meet = ({ layout: { items } }: Plant) => items.get('fence-1')!.solids.flatMap((a) => items.get('curtain-1')!.solids.map((b) => overlap(a, b))).some(Boolean);
    const over = ({ layout: { items } }: Plant) => items.get('fence-1')!.solids.filter((s) => covers(s, s.at.x, 0)).map((s) => +s.at.z.toFixed(2));
    for (const width of [0.6, 1.5, 4]) {
      const plant = cell({ width });
      expect([meet(plant), over(plant), run(plant, 5)]).toEqual([false, [], ['Clear', 'Walker is in the light', 'Clear, crossed once']]);
    }
    expect(over(cell({ width: 0.8, low: 0.9 }))).toEqual([1.29]);
    expect(over(cell({}, 0.5))).toEqual([0]);
  });

  it('sees things that stand in it, but neither marks on the floor nor what is under its light', () => {
    const at = (set: Settings) => says(new Plant(site(curtain(set), item('bench-1')))).text;
    expect([at({}), at({ low: 1.2, height: '1.711' })]).toEqual(['Workbench is in the light', 'Clear']);
  });
});
