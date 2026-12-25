import { describe, expect, it, vi } from 'vitest';
import type { FenceMemory } from '@/core/site/building/fence';
import { planFence } from '@/core/site/building/parts/fence-plan';
import { flat, out, upon } from '@/core/site/frames';
import type { Kind } from '@/core/site/kind';
import { Plant } from '@/core/site/run/plant';
import { solidsNow } from '@/core/site/run/shape';
import { overlap } from '@/core/site/solids';
import type { Item, Settings } from '@/core/site/types';
import { item, site } from '../../../support/site/made';

/** Walks straight on, so far and no further, whatever is in the way. */
const visitor = vi.hoisted((): Kind<{ pace: number; stop: number }, { x: number }> => ({
  id: 'visitor', group: 'people', label: 'Visitor', hint: 'Walks',
  fields: { pace: { type: 'number', label: 'Pace', min: 0, max: 3, step: 0.1, start: 1.2, unit: 'm/s' }, stop: { type: 'number', label: 'Goes', min: 0, max: 20, step: 0.1, start: 20, unit: 'm' } },
  solids: (_it, m) => [{ part: 'visitor', shape: 'drum', at: { x: m?.x ?? 0, y: 0, z: 0, yaw: 0 }, size: [0.54, 0.54, 1.75], moves: true }],
  runs: { start: () => ({ x: 0 }), step: ({ m, it: { set }, dt }) => void (m.x = Math.min(set.stop, m.x + set.pace * dt)), says: () => ({ state: 'works', text: 'Walks' }), adapt: () => {} },
}));
vi.mock('@/core/site/people/all', () => ({ PEOPLE: [visitor] }));

const UP = Math.PI / 2, fence = (set: Settings = {}): Item => item('fence-1', 0, 0, 0, set, [[-3, 0], [3, 0]]);
const door = (plant: Plant) => solidsNow(plant, 'fence-1').find((s) => s.moves)!;
const open = (plant: Plant) => (plant.memory('fence-1') as FenceMemory).open;

/** Everything the fence says on the way, each once. The leaf never touches anyone. */
function run(plant: Plant, seconds: number): string[] {
  const said: string[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    plant.advance(1 / 60);
    const { text } = plant.says('fence-1')!;
    if (text !== said.at(-1)) said.push(text);
    for (const { x, y, r } of plant.bodies()) expect(overlap(door(plant), { part: '', shape: 'box', at: upon(0, x, y), size: [1.4 * r, 1.4 * r, 1.7] })).toBe(0);
  }
  return said;
}

describe('the door of a fence', () => {
  it('opens for whoever comes, from either side, and shuts behind them', () => {
    for (const s of [1, -1]) {
      const plant = new Plant(site(fence(), item('visitor-1', 0, -4 * s, UP * s)));
      expect(run(plant, 10)).toEqual(['Door shut', 'Door opens', 'Door open for Visitor', 'Door shuts', 'Door shut']);
    }
  });

  it('opens in time for whoever comes at a slant, slowly or in a hurry', () => {
    const { door: there } = planFence({ set: { height: '2.3', door: 'middle' }, path: [[-3, 0], [3, 0]], gaps: [] }), middle = out(there!.at, flat(there!.bay / 2));
    for (const pace of [0.7, 1.3, 1.7]) for (const yaw of [42, 90, 138, -42, -90, -138].map((a) => (a * Math.PI) / 180)) {
      const from = out({ ...middle, yaw }, flat(-3)), plant = new Plant(site(fence(), item('visitor-1', from.x, from.y, yaw, { pace })));
      expect(run(plant, 6 / pace + 4), `${yaw} at ${pace}`).toEqual(['Door shut', 'Door opens', 'Door open for Visitor', 'Door shuts', 'Door shut']);
    }
  });

  it('stays shut for those who pass along the fence or walk up to it beside the door, and for a robot that only works or comes near', () => {
    const plant = new Plant(site(fence(), item('visitor-1', -4, 0.5), item('visitor-2', 4, -0.8, Math.PI), item('visitor-3', 2, -2, UP, { stop: 1.6 })));
    plant.robots = [{ id: 'arm', x: 0, y: 1, r: 0.3 }];
    for (let i = 0; i < 80; i++) {
      plant.robots = [{ id: 'arm', x: 0.2 * Math.sin(i), y: 1 + 0.4 * Math.cos(i), r: 0.3 }];
      expect(run(plant, 0.1)).toEqual(['Door shut']);
    }
  });

  it('opens for someone who stands at it, and stays open until they have gone through', () => {
    const at = (stop: number) => site(fence(), item('visitor-1', 0.2, -3, UP, { stop })), plant = new Plant(at(2.35));
    expect(run(plant, 20)).toEqual(['Door shut', 'Door opens', 'Door open for Visitor']);
    plant.refit(at(3));
    expect(run(plant, 20)).toEqual(['Door open for Visitor']);
    plant.refit(at(6));
    expect(run(plant, 8)).toEqual(['Door open for Visitor', 'Door shuts', 'Door shut']);
  });

  it('is opened and shut by order, and says so', () => {
    const plant = new Plant(site(fence()));
    expect(plant.orders('fence-1')).toEqual([{ id: 'open', label: 'Open the door' }]);
    plant.tell('fence-1', 'open');
    expect(run(plant, 30)).toEqual(['Door opens', 'Door open']);
    expect(plant.orders('fence-1')).toEqual([{ id: 'shut', label: 'Shut the door' }]);
    plant.tell('fence-1', 'shut');
    expect(run(plant, 3)).toEqual(['Door shuts', 'Door shut']);
  });

  it('stops for a robot in its way, says who it is, and goes on when that has gone', () => {
    const plant = new Plant(site(fence()));
    plant.tell('fence-1', 'open');
    run(plant, 2);
    plant.robots = [{ id: 'dog', x: 0.1, y: 0, r: 0.3 }];
    plant.tell('fence-1', 'shut');
    expect(run(plant, 5)).toEqual(['Door shuts', 'Door: A robot is in the way']);
    expect(plant.says('fence-1')!.state).toBe('blocked');
    expect(open(plant)).toBeGreaterThan(0.5);
    plant.robots = [];
    expect(run(plant, 3)).toEqual(['Door shuts', 'Door shut']);
  });

  it('stops for goods and other things in its way', () => {
    const plant = new Plant(site(fence(), item('bench-1', 1.4, 0.4)));
    plant.tell('fence-1', 'open');
    expect(run(plant, 5).at(-1)).toBe('Door: Workbench is in the way');
    plant.refit(site(fence()));
    run(plant, 5);
    const good = plant.make('carton', 'fence-1', upon(0));
    plant.move(good, null);
    plant.tell('fence-1', 'shut');
    expect(run(plant, 5).at(-1)).toBe('Door: Carton is in the way');
    plant.drop(good);
    expect(run(plant, 5).at(-1)).toBe('Door shut');
  });

  it('carries on from where it was when a setting changes', () => {
    const plant = new Plant(site(fence()));
    plant.tell('fence-1', 'open');
    run(plant, 0.6);
    const was = open(plant);
    plant.refit(site(fence({ height: '1.4', door: 'start' })));
    expect(open(plant)).toBe(was);
    expect(run(plant, 2).at(-1)).toBe('Door open');
  });
});

describe('a fence', () => {
  const says = (set: Settings, path: Item['path'], ...others: Item[]) => {
    const plant = new Plant(site({ ...fence(set), path }, ...others));
    return [plant.says('fence-1')!.text, plant.orders('fence-1').length];
  };
  it('without a door says whether it is closed, and what keeps it from having one', () => {
    const round = [[0, 0], [3, 0], [3, 3], [0, 3], [0, 0]] as const, small = round.map(([x, y]) => [x / 3, y / 3] as const);
    expect(says({ door: 'none' }, round)).toEqual(['Closed all round', 0]);
    expect(says({ door: 'none' }, round.slice(0, 4))).toEqual(['Open at its ends', 0]);
    expect(says({ door: 'none' }, round, item('belt-1', 3, 1.5))).toEqual(['Open only where something goes through', 0]);
    expect(says({}, small)).toEqual(['No side has room for a door', 0]);
  });
});
