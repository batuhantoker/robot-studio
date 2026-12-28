/** What a job asks of an arm: from where to where it brings things. Somebody who needs no arm for it does the job for a while, and is watched. */
import type { Good } from '../../goods';
import type { Plant } from '../../run/plant';
import type { Pose } from '../../types';

export interface Need {
  good: Good;
  from: string;
  lies: Pose;
  to: string;
  /** Where it could go: to any of these on a belt, elsewhere to the first of them that will do. */
  places: readonly Pose[];
  any: boolean;
  /** What lay beside it then, here and there, where that is on the stage. */
  beside: readonly Good[];
  /** So often it was asked for. */
  times: number;
}

/** Long enough for a pallet to fill up (s). */
const LONG = 900;
/** Nearer to each other than this is the same place (m, rad). */
const SAME = 0.01, LEVEL = 0.05;

const near = ({ x, y, z, yaw }: Pose): string => [...[x, y, z].map((v) => Math.round(v / SAME)), Math.round(yaw / LEVEL)].join();

/** Of the robot at the place `key`, which hasn't come to the stage yet; it is the end of that stage's day. */
export function needsOf(plant: Plant, key: string, seconds = LONG): Need[] {
  const all = new Map<string, Need>(), isBelt = (item: string) => plant.layout.items.get(item)!.kind.group === 'belts';
  plant.team.standsIn(() => { for (let t = 0; t < seconds; t++) plant.advance(1); }, (who, { task: { from, to }, good, lies, places }) => {
    if (who !== key) return;
    const id = [good.what, from, near(lies), to, isBelt(to) || near(places[0])].join(), was = all.get(id);
    if (was) return void was.times++;
    // What rides on a belt moves on.
    const beside = [from, to].filter((item) => !isBelt(item)).flatMap((item) => plant.on(item)).filter((g) => g !== good).map((g): Good => ({ ...g, on: null, at: plant.poseOf(g) }));
    all.set(id, { good: { ...good }, from, lies, to, places, any: isBelt(to), beside, times: 1 });
  });
  // What still rides on a belt would be in the way there.
  for (const good of [...plant.goods.values()]) plant.drop(good);
  return [...all.values()].map((need) => (need.any ? { ...need, places: plant.places(need.good, need.to) } : need));
}
