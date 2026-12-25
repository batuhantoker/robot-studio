import { describe, expect, it } from 'vitest';
import { parting } from '@/core/site/belts/parts/fork';
import { fieldOf, hasLeft, rowAt } from '@/core/site/belts/parts/wheels';
import { type SplitMemory, type SplitSet, split } from '@/core/site/belts/split';
import type { GoodId } from '@/core/site/goods';
import type { Made } from '@/core/site/kind';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { chain, joined, portsOf, site } from '../../../support/site/made';
import { but, count, fed, lostBy } from '../../../support/site/stages/junctions';
import { Watch } from '../../../support/site/watch';

const ID = 'split-1', FORMS = ['30', '45'].flatMap((angle) => ['left', 'right'].map((side) => ({ angle, side })));
const memory = (plant: Plant) => plant.memory(ID) as SplitMemory, said = (plant: Plant) => plant.says(ID)?.text;
const out = (plant: Plant) => [count(plant, 'outfeed-2'), count(plant, 'outfeed-3')];
const run = (plant: Plant, seconds: number) => [...new Watch(plant).run(seconds).wrong];

/** Cartons and boxes in turn on one line, out of a merge, into a split. */
function mixed(set: Settings, hold: readonly string[] = [], every = 5): Plant {
  const both = joined('merge-1', {}, 'out', { x: 0, y: 0, yaw: 0 }), feeds = portsOf(both).filter((p) => p.way === 'in').flatMap((p, i) => {
    const belt = joined(`belt-${8 + i}`, {}, 'out', p.at);
    return [belt, joined(`infeed-${8 + i}`, { what: i ? 'box' : 'carton', every }, 'out', portsOf(belt)[0].at)];
  });
  const [it] = chain({ x: 0, y: 0, yaw: 0 }, [ID, set]), ends = portsOf(it).filter((p) => p.way === 'out').flatMap((p, i) => chain(p.at, [`belt-${2 + i}`, { hold: hold.includes(p.id) }], [`outfeed-${2 + i}`]));
  return new Plant(site(both, ...feeds, it, ...ends));
}
const whatOn = (plant: Plant, id: string) => [...new Set(plant.on(id).map((g) => g.what))];

describe('a split', () => {
  it('sends goods straight on and aside in turn', () => {
    for (const form of FORMS) for (const what of ['tote', 'box'] as const) {
      const plant = new Plant(fed(ID, form, [what])), lanes = new Map<string, string>(), watch = new Watch(plant);
      for (let i = 0; i < 2400; i++) {
        watch.run(1 / 30);
        for (const r of memory(plant).runs) if (r.go) lanes.set(r.good, r.lane);
      }
      expect([...watch.wrong]).toEqual([]);
      [...lanes.values()].forEach((lane, i) => expect(lane).toBe(i % 2 ? 'side' : 'main'));
      const [main, side] = out(plant);
      expect(Math.abs(main - side)).toBeLessThanOrEqual(1);
      expect(side).toBeGreaterThan(5);
    }
  });

  it('sends one kind of good aside, and the rest straight on', () => {
    const plant = mixed({ sends: 'box' });
    for (let i = 0; i < 20; i++) {
      expect(run(plant, 5)).toEqual([]);
      expect([...whatOn(plant, 'belt-2'), 'carton']).not.toContain('box');
      expect([...whatOn(plant, 'belt-3'), 'box']).not.toContain('carton');
    }
    expect(Math.min(...out(plant))).toBeGreaterThan(8);
  });

  it('sends aside what was turned down before it', () => {
    const plant = new Plant(fed(ID, { sends: 'rejected' }, ['carton'], { every: 4 })), sent = new Map<string, string>(), seen = new Set<string>();
    for (let i = 0; i < 3000; i++) {
      plant.advance(1 / 30);
      for (const g of plant.on('belt-1')) if (!seen.has(g.id)) (seen.add(g.id), seen.size % 3 === 0 && g.done.push('checked', 'rejected'));
      for (const n of [2, 3]) for (const g of plant.on(`belt-${n}`)) sent.set(g.id, `${n} ${g.done.includes('rejected')}`);
    }
    expect([...new Set(sent.values())].sort()).toEqual(['2 false', '3 true']);
  });

  it('has turned the wheels under a good before it comes, and none turn while something lies on them', () => {
    for (const form of FORMS) {
      const set = { ...form, width: 0.6, height: 0.85, speed: 0.3 }, plant = new Plant(fed(ID, form, ['carton'])), field = fieldOf(parting(set));
      let was = [...memory(plant).turns], moved = 0;
      for (let i = 0; i < 1800; i++) {
        plant.advance(1 / 30);
        const { turns, runs } = memory(plant);
        for (const r of runs) {
          const good = plant.goods.get(r.good);
          if (!r.go || good?.on !== ID) continue;
          turns.forEach((turn, row) => {
            if (row > rowAt(field, good, good.at) || hasLeft(field, row, good, good.at)) return;
            expect([r.good, row, turn]).toEqual([r.good, row, r.lane === 'side' ? 1 : 0]);
          });
        }
        moved += turns.filter((v, k) => v !== was[k]).length;
        was = [...turns];
      }
      expect(moved).toBeGreaterThan(50);
    }
  });
});

describe('a split with a full way', () => {
  it('says so, and in turn passes over it', () => {
    for (const [held, text, way] of [['side', 'The side is full, all go straight on', 0], ['out', 'Straight on is full, all go to the side', 1]] as const) for (const form of FORMS) {
      const plant = new Plant(fed(ID, form, ['carton'], { hold: [held] }));
      expect(run(plant, 60)).toEqual([]);
      const was = out(plant)[way];
      expect(run(plant, 60)).toEqual([]);
      expect(plant.says(ID)).toEqual({ state: 'works', text });
      expect(out(plant)[way]).toBeGreaterThan(was + 5);
      expect(out(plant)[1 - way]).toBe(0);
    }
  });

  it('still lets by what is meant for the other one, until one for the full way stands in front', () => {
    const plant = mixed({ sends: 'box' }, ['side'], 8);
    let past = 0;
    for (let i = 0; i < 40 && plant.says(ID)?.state !== 'blocked'; i++) {
      const was = out(plant)[0];
      expect(run(plant, 5)).toEqual([]);
      if (said(plant) === 'The side is full') past += out(plant)[0] - was;
    }
    expect(plant.says(ID)).toEqual({ state: 'blocked', text: 'The side is full' });
    expect(past).toBeGreaterThan(0);
    plant.refit(but(plant, 'belt-3', { hold: false }));
    const before = out(plant);
    expect(run(plant, 60)).toEqual([]);
    out(plant).forEach((n, i) => expect(n).toBeGreaterThan(before[i] + 1));
  });

  it('says when both are full, leaves nothing in the mouth, and goes on by whichever gets free', () => {
    for (const form of FORMS) for (const [what, width] of [['carton', 0.6], ['bar', 0.8], ['tote', 1]] as [GoodId, number][]) for (const free of [2, 3]) {
      const plant = new Plant(fed(ID, { ...form, width }, [what], { every: 2, hold: ['out', 'side'] }));
      while (plant.time < 200 && said(plant) !== 'Both ways are full') plant.advance(1 / 30);
      expect(plant.says(ID)).toEqual({ state: 'blocked', text: 'Both ways are full' });
      plant.advance(20);
      plant.refit(but(plant, `belt-${free}`, { hold: false }));
      expect(run(plant, 60)).toEqual([]);
      expect(out(plant)[free - 2]).toBeGreaterThan(4);
      expect(out(plant)[3 - free]).toBe(0);
    }
  });

  it('has no use for a way that leads nowhere, and is not stopped by it', () => {
    const plant = new Plant(fed(ID, { width: 0.8, angle: '30' }, ['bar'], { every: 2 })), items = plant.layout.site.items.filter((i) => !['belt-2', 'outfeed-2'].includes(i.id)), open = new Plant(site(...items));
    expect(run(open, 120)).toEqual([]);
    expect(said(open)).toBe('Straight on is full, all go to the side');
    expect(count(open, 'outfeed-3')).toBeGreaterThan(8);
  });
});

describe('a split of any size', () => {
  it('brings goods through both ways, also when it is changed in the middle', () => {
    const sizes: [Settings, GoodId][] = [[{ width: 0.2 }, 'box'], [{ width: 0.4, height: 0.3 }, 'tote'], [{ width: 1, height: 1.2 }, 'tote'], [{ width: 1 }, 'blank']];
    for (const form of FORMS) for (const [size, what] of sizes) {
      const plant = new Plant(fed(ID, { ...form, ...size, speed: 0.5 }, [what], { every: 2, speed: 0.5 }));
      expect([size, ...run(plant, 40)]).toEqual([size]);
      expect(Math.min(...out(plant))).toBeGreaterThan(3);
      plant.refit(fed(ID, { ...form, ...size, angle: form.angle === '30' ? '45' : '30', speed: 0.2 }, [what], { every: 2 }));
      expect([size, ...run(plant, 20)]).toEqual([size]);
    }
  });

  it('loses nothing by another speed, or by sending others aside, however full it is', () => {
    const sets: Settings[] = [{ speed: 0.45 }, { speed: 0.2 }, { sends: 'box' }, { sends: 'turn' }, { speed: 0.45 }, { speed: 0.2 }, { sends: 'box' }];
    for (const angle of ['30', '45']) for (const hold of [['out'], ['out', 'side']]) expect(lostBy(new Plant(fed(ID, { angle, width: 0.5 }, ['bar'], { every: 1.5, hold })), ID, sets)).toBe(0);
  });

  it('starts with its wheels straight and as many rows of them as fit', () => {
    for (const width of [0.2, 0.6, 1]) for (const form of FORMS) {
      const it = { set: { ...form, width, height: 0.85, speed: 0.3, sends: 'turn' } } as Made<SplitSet>, { turns } = split.runs!.start(it) as SplitMemory;
      expect(turns.every((v) => v === 0)).toBe(true);
      expect(turns.length).toBeGreaterThan(4);
    }
  });
});
