/** Who changes pallets on a stage. */
import type { Layout } from '../layout';
import type { Around } from '../run/behaviour';
import type { TruckMemory } from './memory';

interface Service {
  truck: boolean;
  dock: boolean;
  /** What people and robots take things `from` and bring them `to`: "to pallet-1". */
  hands: ReadonlySet<string>;
}

const kept = new WeakMap<Layout, Service>();

export function serviceOf(layout: Layout): Service {
  const was = kept.get(layout);
  if (was) return was;
  const { items, site: { robots = [] } } = layout, kinds = new Set([...items.values()].map(({ kind }) => kind.id)), jobs = [...[...items.values()].map(({ it }) => it.set), ...robots.map(({ set = {} }) => set)];
  const now = { truck: kinds.has('truck'), dock: kinds.has('dock'), hands: new Set(jobs.flatMap((set) => ['from', 'to'].map((stop) => `${stop} ${set[stop]}`))) };
  kept.set(layout, now);
  return now;
}

/** Whether there is a truck, and a dock it can take pallets to. */
export const isServed = (layout: Layout): boolean => serviceOf(layout).truck && serviceOf(layout).dock;

/** Whether nobody sees to a pallet that is done with: no truck, and nobody who takes things off it again, or brings some once it is empty. */
export const isLeft = (layout: Layout, place: string, empty: boolean): boolean => !serviceOf(layout).truck && !serviceOf(layout).hands.has(`${empty ? 'to' : 'from'} ${place}`);

/** Whether a place that has none is still to get its next pallet. */
export const isComing = (around: Around, place: string): boolean =>
  isServed(around.layout) || [...around.layout.items.values()].some(({ item, kind }) => kind.id === 'truck' && (around.memory(item.id) as TruckMemory).place === place);
