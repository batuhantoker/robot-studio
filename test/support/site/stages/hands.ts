/** What the robots of a ready-made stage do there, without any robot: a good every few seconds from where they take them to where they put them. */
import type { Good } from '@/core/site/goods';
import { hasJob } from '@/core/site/robots/fields';
import type { Plant } from '@/core/site/run/plant';
import type { Pose } from '@/core/site/types';

/** Ask once a second of the stage; every so many times somebody lends a hand. */
export function lentHands(plant: Plant, every = 5): () => void {
  const { items, site: { robots = [] } } = plant.layout, jobs = robots.filter((r) => hasJob(r.set)).map(({ key, set }) => ({ key, ...(set as Record<'from' | 'at' | 'to', string>) }));
  const next = (from: string, to: string, is: (g: Good) => boolean = () => true): [Good, Pose, string] | undefined =>
    plant.on(from).filter((g) => plant.free(g) && is(g)).flatMap((g) => plant.places(g, to).slice(0, 1).map((at): [Good, Pose, string] => [g, at, to]))[0];
  let n = 0;
  return () => {
    if (++n % every) return;
    for (const { key, from, at, to } of jobs) {
      const goes = (at && next(at, to, (g) => g.done.length > 0)) || next(from, at || to);
      if (!goes) continue;
      plant.take(goes[0], null, key);
      plant.put(goes[0], goes[2], goes[1]);
      if (items.get(goes[2])!.kind.group === 'machines') plant.tell(goes[2], 'start');
    }
  };
}
