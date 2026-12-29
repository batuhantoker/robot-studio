/** How much of a part, or of what there is to do to each car, gets done from where the robots stand. */
import type { Mate } from '../run/behaviour';
import { ORDER } from '../surface/finishes';
import { AtCar } from './car/at-car';
import { Finisher } from './cover/finisher';
import type { AtWork } from './roles';

export interface Gets {
  does: Mate['does'];
  share: number;
  /** Of so many places, spots, strokes or panels. */
  of: number;
}

const AT_CARS: readonly Mate['does'][] = ['weld', 'fit', 'paint'];

function onCars(all: readonly AtCar[]): Gets[] {
  const known = all.map(({ gets, craft: { does } }) => ({ does, gets }));
  if (known.some(({ gets }) => !gets)) return [];
  return AT_CARS.flatMap((does) => {
    const some = known.filter((k) => k.does === does), sum = (what: 'all' | 'some') => some.reduce((n, { gets }) => n + gets![what], 0), of = sum('all');
    return of ? [{ does, share: sum('some') / of, of }] : [];
  });
}

/** What becomes of it for each thing that those do to it who work there; nothing until that is known of all of them. */
export function getsOf(workers: readonly (AtWork | undefined)[]): Gets[] {
  const atCars = workers.filter((w) => w instanceof AtCar);
  if (atCars.length) return atCars.length < workers.length ? [] : onCars(atCars);
  const coats = workers.flatMap((w) => (w instanceof Finisher && w.coat ? [{ coat: w.coat, finish: w.finish }] : []));
  if (coats.length < workers.length) return [];
  return ORDER.flatMap((does) => {
    const some = coats.filter((c) => c.finish.does === does), of = some[0]?.coat.length;
    return of ? [{ does, share: some[0].coat.filter((_, i) => some.some(({ coat, finish }) => coat[i] >= finish.enough)).length / of, of }] : [];
  });
}
