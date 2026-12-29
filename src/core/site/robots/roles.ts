/** Who does the job of a robot: that hangs on what it wears, and on what it works at. */
import { CRAFTS } from '../car/crafts/all';
import type { Layout } from '../layout';
import type { Mate } from '../run/behaviour';
import type { Plant } from '../run/plant';
import type { Wears } from '../surface/tools';
import type { Spot } from '../types';
import type { Arm } from './arm/types';
import type { AtCar, Feet } from './car/at-car';
import { ByCar } from './car/by-car';
import { Sprayer } from './car/sprayer';
import { Welder } from './car/welder';
import { Brush } from './cover/brush';
import { Finisher } from './cover/finisher';
import type { JobSet } from './fields';
import { StandIn } from './work/stand-in';
import { Worker } from './work/worker';

/** One that carries things about, one that goes all over a part, or one that works on cars. */
export type AtWork = Worker | Finisher | AtCar;

/** Somebody who does the job of a robot that hasn't come, and needs no arm for it. */
export type Hand = StandIn | Brush | ByCar;

type OfCars = new (plant: Plant, key: string, set: JobSet, arm: Arm, feet: Feet, mates: () => readonly AtWork[], q?: readonly number[]) => AtCar;
const AT_CARS: Readonly<Partial<Record<Mate['does'], OfCars>>> = { weld: Welder, paint: Sprayer };

export const wornBy = ({ covers, welds }: Arm): Wears | null => covers ?? (welds ? { does: 'weld' } : null);

/** What somebody who wears that does to what stands still at an item; null where one has no use for the other. */
export function doesAt({ items }: Layout, on: unknown, wears: Wears | null): Mate['does'] | null {
  const kind = items.get(String(on))?.kind;
  if (!wears || !kind || (kind.cars ? !CRAFTS[wears.does] : wears.does === 'weld')) return null;
  return wears.does;
}

/** Null where its tool has nothing to do. */
function roleOf(layout: Layout, { on }: JobSet, arm: Arm): typeof Worker | typeof Finisher | OfCars | null {
  const does = doesAt(layout, on, wornBy(arm));
  if (arm.welds || layout.items.get(on)?.kind.cars) return (does && AT_CARS[does]) ?? null;
  return arm.covers ? Finisher : Worker;
}

/** Whether its job is still one for the same sort of worker. */
export const isStill = (one: AtWork, layout: Layout, job: JobSet, arm: Arm): boolean => one.constructor === roleOf(layout, job, arm);

/** The robot itself, once it has come. `others` are the rest of them that work there, and `feet` where those stand that do the same to cars. A text says why it can't do anything there. */
export function employed(plant: Plant, key: string, job: JobSet, arm: Arm, others: () => readonly AtWork[], feet: Feet, q?: readonly number[]): AtWork | string {
  const Role = roleOf(plant.layout, job, arm);
  if (!Role) return 'Its tool has nothing to do there';
  if (Role === Worker) return new Worker(plant, key, job, arm, () => others().filter((w) => w instanceof Worker), others, q);
  if (Role === Finisher) return new Finisher(plant, key, job, arm, () => others().filter((w) => w instanceof Finisher), others, q);
  return new (Role as OfCars)(plant, key, job, arm, feet, others, q);
}

/** Somebody who stands in for it; `brushes` are those who go all over parts as well. */
export function standIn(plant: Plant, key: string, { at, entry }: { at: Spot; entry?: string }, job: JobSet, wears: Wears | null, feet: Feet, brushes: Brush[]): Hand {
  const does = doesAt(plant.layout, job.on, wears);
  if (does && plant.layout.items.get(job.on)!.kind.cars) return new ByCar(plant, key, job, CRAFTS[does]!, feet);
  if (!does || !wears || !('wide' in wears)) return new StandIn(plant, key, at, job, entry);
  const brush: Brush = new Brush(plant, key, at, job, wears, () => brushes.filter((b) => b !== brush));
  brushes.push(brush);
  return brush;
}
