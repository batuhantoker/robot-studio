/** Whoever goes over a part for a robot that hasn't come yet. */
import { describe, expect, it } from 'vitest';
import type { Covers } from '@/core/site/surface/finishes';
import { finishOf } from '@/core/site/surface/finishes';
import { countOf } from '@/core/site/surface/patch';
import { rowsOf } from '@/core/site/surface/rows';
import type { Work } from '@/core/site/surface/work';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { runs } from '../../../../support/site/arms';
import { item, site } from '../../../../support/site/made';

const TOOLS: Record<string, Covers> = { sands: { does: 'sand', wide: 0.067 }, paints: { does: 'paint', wide: 0.064 } }, PART = { part: 'panel', length: 0.8, width: 0.4, every: 10 };
/** Nobody has come yet; each is called by what it will do, with a number after that. */
function empty(set: Settings, ...keys: string[]): Plant {
  const plant = new Plant({ ...site(item('holder-1', 0, 0, 0, { ...PART, ...set })), robots: keys.map((key, i) => ({ key, at: { x: 0.8, y: 0.4 * (i % 2 ? -1 : 1), yaw: Math.PI }, set: { on: 'holder-1' } })) });
  plant.team.wears = (key) => TOOLS[key.replace(/\d/, '')] ?? null;
  return plant;
}
const part = (plant: Plant) => plant.memory('holder-1') as Work, patchOn = ({ layout: { items } }: Plant) => { const { kind, it } = items.get('holder-1')!; return kind.surface!(it); };
const ahead = (plant: Plant, seconds: number, each?: () => void) => plant.team.standsIn(() => void runs(plant, seconds, each));

describe('a robot that hasn’t come', () => {
  it('goes over all of the part, in the time that its rows take', () => {
    const plant = empty({}, 'sands'), sand = finishOf(TOOLS.sands), patch = patchOn(plant), { vs } = rowsOf(patch, sand);
    let took = 0;
    ahead(plant, 120, () => { if (part(plant).n === 1 && part(plant).is === 'there') took = plant.time; });
    expect(took).toBeGreaterThan((vs.length * (patch.long - 0.1)) / sand.pace);
    expect(took).toBeLessThan((vs.length * patch.long) / sand.pace + vs.length + 1);
    expect([plant.tally.went, plant.tally.of('sands').parts]).toEqual([1, 1]);
  });

  it('takes half as long at twice the speed', () => {
    const [usual, fast] = [100, 200].map((speed) => {
      const plant = empty({}, 'sands'), { site } = plant.layout;
      plant.refit({ ...site, robots: [{ ...site.robots![0], set: { on: 'holder-1', speed } }] });
      ahead(plant, 200);
      return part(plant).last!.took - 10;
    });
    expect(fast / usual).toBeGreaterThan(0.48);
    expect(fast / usual).toBeLessThan(0.62);
  });

  it('gives as much of it as a real one', () => {
    for (const key of ['sands', 'paints']) {
      const plant = empty({ part: 'hood' }, key), does = TOOLS[key].does;
      let most = 0;
      ahead(plant, 100, () => { if (part(plant).n === 1) most = part(plant).done[does] ?? 0; });
      expect(most / countOf(patchOn(plant))).toBeGreaterThan(0.93);
    }
  });

  it('waits until it is its turn, and shares the work with one that does the same', () => {
    const plant = empty({}, 'paints', 'sands1', 'sands2'), said = new Set<string>(), jobs: string[] = [];
    ahead(plant, 70, () => {
      const { n, job } = part(plant);
      if (n === 1 && job && jobs.at(-1) !== job) jobs.push(job);
      if (job === 'sand') said.add(plant.team.says('paints')!.text);
    });
    expect(jobs).toEqual(['sand', 'paint']);
    expect([...said]).toEqual(['Looks for something to do']);
    const [a, b] = ['sands1', 'sands2'].map((k) => plant.tally.of(k).works);
    expect(Math.min(a, b) / Math.max(a, b)).toBeGreaterThan(0.6);
  });

  it('is gone again after that, and the part is as it left it', () => {
    const plant = empty({}, 'sands');
    ahead(plant, 10);
    const { done } = part(plant);
    expect(done.sand).toBeGreaterThan(50);
    expect(plant.team.says('sands')).toBeNull();
    runs(plant, 5);
    expect(part(plant).done).toEqual(done);
  });

  it('has something to do right away, and nothing without a part or with a tool that nobody knows', () => {
    const [plant, bare] = [empty({}, 'sands'), empty({}, 'holds')];
    plant.team.findsWork();
    expect(plant.time).toBeLessThan(0.5);
    ahead(bare, 5);
    expect([bare.team.says('holds'), part(bare).job]).toEqual([null, '']);
  });
});
