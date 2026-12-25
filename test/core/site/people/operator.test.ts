import { describe, expect, it, vi } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import { item, site } from '../../../support/site/made';
import { PeopleWatch } from './watch';

vi.mock('@/core/site/machines/all', async () => {
  const { press, spindle } = await import('./machines');
  return { MACHINES: [press, spindle] };
});

const Q = Math.PI / 2;
const count = (plant: Plant): number => (plant.memory('outfeed-1') as { count: number }).count;
const comes = (what: string) => [item('infeed-1', 2.6, -3.45, Q, { every: 9, what, width: 0.4 }), item('belt-1', 2.6, -2, Q, { length: 2, width: 0.4 })];
const goes = [item('belt-2', 2.8, 2.4, 0, { length: 1.6 }), item('outfeed-1', 4.05, 2.4)];
const operator = (set: object) => item('operator-1', 2.2, 0.4, 0, { from: 'belt-1', to: 'belt-2', ...set });

/** What they say in the course of a run, each once. */
function hears(plant: Plant, watch: PeopleWatch, seconds: number): Set<string> {
  const said = new Set<string>();
  watch.run(seconds, () => void said.add(plant.says('operator-1')!.text));
  return said;
}

describe('an operator at a machine', () => {
  it('loads it, waits beside it and brings away what is done', () => {
    const plant = new Plant(site(item('press-1', 0, 0, 0, { cycle: 12 }), ...comes('blank'), ...goes, operator({ at: 'press-1' }))), watch = new PeopleWatch(plant), said = hears(plant, watch, 200);
    expect([...watch.wrong]).toEqual([]);
    expect(count(plant)).toBeGreaterThanOrEqual(5);
    expect([...said]).toEqual(expect.arrayContaining(['Gets a part for Press', 'Loads Press', 'Waits for Press', 'Unloads Press', 'Carries a metal block to Belt 2']));
  });

  it('starts one that doesn’t start by itself', () => {
    const plant = new Plant(site(item('press-1', 0, 0, 0, { cycle: 12, auto: false }), ...comes('blank'), ...goes, operator({ at: 'press-1' }))), watch = new PeopleWatch(plant), said = hears(plant, watch, 150);
    expect([...watch.wrong]).toEqual([]);
    expect(said).toContain('Starts Press');
    expect(count(plant)).toBeGreaterThanOrEqual(3);
  });

  it('puts a bar in on its side where it is held by one end, and gets it out again', () => {
    const plant = new Plant(site(item('spindle-1', 0, 0, 0, { cycle: 10 }), ...comes('bar'), ...goes, operator({ at: 'spindle-1' }))), watch = new PeopleWatch(plant).run(180);
    expect([...watch.wrong]).toEqual([]);
    expect(count(plant)).toBeGreaterThanOrEqual(4);
  });

  it('only looks after it with nowhere to take parts from or bring them to', () => {
    const plant = new Plant(site(item('press-1'), item('operator-1', 2.2, 0.4, 0, { at: 'press-1' }))), watch = new PeopleWatch(plant), said = hears(plant, watch, 60);
    expect([...watch.wrong]).toEqual([]);
    expect([...said]).toEqual(expect.arrayContaining(['Looks after Press', 'Checks Press']));
  });

  it('says that finished parts have nowhere to go', () => {
    const plant = new Plant(site(item('press-1', 0, 0, 0, { cycle: 5 }), ...comes('blank'), operator({ at: 'press-1', to: '' })));
    new PeopleWatch(plant).run(60);
    expect(plant.says('operator-1')).toEqual({ state: 'blocked', text: 'Has nowhere to put finished parts' });
  });
});

it('an operator leaves finished parts where they are when the next place can’t take them, and says so', () => {
  // The bench is so small that it is soon full.
  for (const [id, set, seconds] of [['press-1', { cycle: 5 }, 60], ['bench-1', { length: 0.6, depth: 0.4 }, 330]] as const) {
    const plant = new Plant(site(item(id, 0, 0, 0, set), ...comes('blank'), item('rollers-1', 2.8, 2.4), operator({ at: id, to: 'rollers-1' }))), watch = new PeopleWatch(plant).run(seconds);
    expect([...watch.wrong]).toEqual([]);
    expect([plant.on('operator-1'), plant.says('operator-1')]).toEqual([[], { state: 'blocked', text: 'Can’t put a metal block on Rollers' }]);
  }
});

describe('an operator at a bench', () => {
  it('works on what lies there, and takes it on', () => {
    const plant = new Plant(site(item('infeed-1', -2.45, 0, 0, { every: 10, what: 'box' }), item('belt-1', -1, 0, 0, { length: 2 }), item('bench-1', 1.5, 3, -Q), item('belt-2', 4, 0, 0, { length: 2 }), item('outfeed-1', 5.45, 0), item('operator-1', 1.2, 1, 0, { at: 'bench-1', from: 'belt-1', to: 'belt-2' })));
    const watch = new PeopleWatch(plant), said = hears(plant, watch, 150);
    expect([...watch.wrong]).toEqual([]);
    expect(count(plant)).toBeGreaterThanOrEqual(3);
    expect([...said]).toEqual(expect.arrayContaining(['Works at Workbench', 'Takes a part from Workbench']));
  });

  it('just works when nothing comes, and says so when there is no bench', () => {
    const plant = new Plant(site(item('bench-1'), item('operator-1', 2, 1, 0, { at: 'bench-1' }), item('operator-2', 2, -2, 0, {}))), watch = new PeopleWatch(plant).run(30);
    expect([...watch.wrong]).toEqual([]);
    expect([plant.says('operator-1')!.text, plant.says('operator-2')!.text]).toEqual(['Works at Workbench', 'Has no place to work']);
  });
});
