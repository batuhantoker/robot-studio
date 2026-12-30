/** What jobs ask of an arm: from where to where it brings things. Somebody who needs no arm for them does the jobs for a while, and is watched. */
import type { Good } from '../../goods';
import type { Plant } from '../../run/plant';
import type { Pose } from '../../types';
import { beside } from '../work/stand-in';

export interface Need {
  good: Good;
  from: string;
  lies: Pose;
  to: string;
  /** Where it could go: to any of these on a belt, elsewhere to the first of them that will do. */
  places: readonly Pose[];
  any: boolean;
  /** What lay beside it then, here and there, where that is on the stage; and what of that lay where it went. */
  beside: readonly Good[];
  there: readonly Good[];
  /** So often it was asked for. */
  times: number;
}

/** Long enough for a pallet to fill up (s). */
export const LONG = 900;
/** Nearer to each other than this is the same place (m, rad). */
const SAME = 0.01, LEVEL = 0.05;

const near = ({ x, y, z, yaw }: Pose): string => [...[x, y, z].map((v) => Math.round(v / SAME)), Math.round(yaw / LEVEL)].join();

/** Of the robots at these places, by their keys, which haven't come to the stage yet; it is the end of that stage's day. `each` hears of every second. */
export function needsBy(plant: Plant, keys: readonly string[], seconds = LONG, each = () => {}): Map<string, Need[]> {
  const by = new Map(keys.map((key) => [key, new Map<string, Need>()])), isBelt = (item: string) => plant.layout.items.get(item)!.kind.group === 'belts';
  plant.team.standsIn(() => { for (let t = 0; t < seconds; t++, each()) plant.advance(1); }, (who, { task: { from, to }, good, lies, places, left }) => {
    const all = by.get(who);
    if (!all) return;
    const id = [good.what, from, near(lies), to, isBelt(to) || near(places[0])].join(), was = all.get(id);
    if (was) return void was.times++;
    // What rides on a belt moves on.
    const there = isBelt(to) ? [] : beside(plant, to, good);
    all.set(id, { good: { ...good, on: null, at: lies }, from, lies, to, places, any: isBelt(to), beside: [...(isBelt(from) ? [] : left), ...there], there, times: 1 });
  });
  // What still rides on a belt would be in the way there.
  for (const good of [...plant.goods.values()]) plant.drop(good);
  return new Map([...by].map(([key, all]) => [key, [...all.values()].map((need) => (need.any ? { ...need, places: plant.places(need.good, need.to) } : need))]));
}

/** The same for one of them. */
export const needsOf = (plant: Plant, key: string, seconds = LONG): Need[] => needsBy(plant, [key], seconds).get(key)!;
