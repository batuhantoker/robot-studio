/** Robots that go all over parts, for tests that load none: at one in a holder at the origin, or those of a ready-made stage. */
import { type Vec3, norm, sub } from '@/core/math/linear/vec';
import type { EffectorKind } from '@/core/robot/schema/types';
import type { Finisher } from '@/core/site/robots/cover/finisher';
import type { Plant } from '@/core/site/run/plant';
import type { Covers } from '@/core/site/surface/finishes';
import { countOf } from '@/core/site/surface/patch';
import { type Wears, wearsOf } from '@/core/site/surface/tools';
import type { Work } from '@/core/site/surface/work';
import type { Settings, Site } from '@/core/site/types';
import { type Worker, staffed } from './arms';
import { item } from './made';

export const SAND: Covers = { does: 'sand', wide: 0.067 }, PAINT: Covers = { does: 'paint', wide: 0.064 }, SCAN: Covers = { does: 'scan', wide: 0.155 }, PART = { part: 'panel', length: 0.5, width: 0.3, lean: 45, low: 0.6, every: 5 };

const BY: Readonly<Record<string, Covers>> = { sander: SAND, spray_gun: PAINT, scanner: SCAN };
/** What the arms of a ready-made stage do to parts and cars, by the tools they come with. */
export const wornOn = ({ robots = [] }: Site) => (key: string): Wears | null => {
  const tool = robots.find((r) => r.key === key)?.set?.tool as EffectorKind | undefined;
  return (tool && BY[tool]) ?? wearsOf(tool);
};

/** Before the part, facing it, so far to the side and so far off. */
export const at = (y = 0, x = 0.7) => ({ x, y, yaw: Math.PI });
export const by = (covers: Covers, y = 0, set: Settings = { on: 'holder-1' }): Worker => ({ at: at(y), set, arm: { covers } });
export const bench = (...crew: Worker[]): Plant => staffed([item('holder-1', 0, 0, 0, PART)], ...crew);

export const robot = (plant: Plant, key = 'main') => plant.team.worker(key) as Finisher;
export const part = (plant: Plant) => plant.memory('holder-1') as Work;
export const patchOn = ({ layout: { items } }: Plant) => { const { kind, it } = items.get('holder-1')!; return kind.surface!(it); };
/** The share of the part that is sanded. */
export const sanded = (plant: Plant): number => (part(plant).done.sand ?? 0) / countOf(patchOn(plant));

/** How far a place on the stage is from the part (m). */
export function offPart(plant: Plant, p: Vec3): number {
  const { dots } = patchOn(plant);
  let least = Infinity;
  for (let k = 0; k < dots.length; k += 3) least = Math.min(least, norm(sub(p, [dots[k], dots[k + 1], dots[k + 2]])));
  return least;
}

/** Seconds until something is so. */
export function until(plant: Plant, is: () => boolean, most = 120): number {
  const { time } = plant;
  while (!is() && plant.time - time < most) plant.advance(1 / 60);
  return plant.time - time;
}
