/** How a stage does with a part that robots go all over: it runs until they have done a whole one. */
import { Finisher } from '../../../core/site/robots/cover/finisher';
import type { Fit } from '../../../core/site/robots/spot/cover/find';
import type { Place } from '../../../core/site/robots/spot/look';
import type { Plant } from '../../../core/site/run/plant';
import type { Work } from '../../../core/site/surface/work';

/** No part takes longer than this at the usual speed, and nobody comes any more where it has got nothing for so long (s). */
const LONGEST = 3600, QUIET = 300;
/** So many places are tried at the most, and so many that do for it where others work on the same part. */
const TRIES = 5, SOME = 3;
/** So much less of a part is as good as what it looked like. */
const SHORT = 0.02;

export interface Done {
  /** The share of the part that got what it needs, of all that was done to it, and the time from that part to the next one (s). */
  share: number;
  took: number;
}

/** From now on until what the robot at the place `key` works on is done with. A text says why it doesn't come to that. */
export function donePart(plant: Plant, key: string): Done | string {
  const { team } = plant, its = team.worker(key), says = () => team.says(key)?.text ?? '';
  if (!(its instanceof Finisher)) return says();
  const { set: { on, speed } } = its, now = () => plant.memory(on) as Work, { n } = now();
  for (let t = 0; now().n === n; t++) {
    plant.advance(1);
    const { state, passing } = team.says(key)!;
    if ((state === 'blocked' && passing) || now().still > QUIET || t > LONGEST * Math.max(1, 100 / speed)) return says();
  }
  const { past, took } = now().last!;
  return { share: past.reduce((sum, d) => sum + d.share, 0) / past.length, took };
}

/** `goes` runs the stage with it at a place. The best is where most of the part gets done, and then where that is quickest. */
export async function bestOver(all: Generator<Fit, string>, isAlone: boolean, goes: (place: Place) => Promise<Done | string>): Promise<Place | string> {
  const tried: { place: Place; done: Done }[] = [], whys: string[] = [];
  for (let i = 0, good = 0; i < TRIES && good < (isAlone ? 1 : SOME); i++) {
    const next = all.next(), done = next.done ? next.value : await goes(next.value);
    if (typeof done === 'string') whys.push(done);
    else {
      const { gets, at, stand } = next.value as Fit;
      if (done.share) tried.push({ place: { at, stand }, done });
      good += Number(done.share > gets - SHORT);
    }
    if (next.done) break;
  }
  const share = ({ done }: { done: Done }) => Math.round(100 * done.share), [best] = tried.sort((a, b) => share(b) - share(a) || a.done.took - b.done.took);
  return best?.place ?? whys.find(Boolean) ?? 'Finds nothing to do';
}
