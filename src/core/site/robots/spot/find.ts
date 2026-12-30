/** Places for a robot to do its job from: those where it finds its way to everything and back. */
import type { Good } from '../../goods';
import type { Layout } from '../../layout';
import { nameOf } from '../../people/jobs/words';
import type { Plant } from '../../run/plant';
import type { Arm } from '../arm/types';
import { errandFor } from '../work/errand';
import { Planner } from '../work/planner';
import { unfit } from '../work/why';
import type { Floor } from './floor';
import { type Place, type Seeker, placesFor } from './look';
import type { Need } from './needs';

/** So many places are tried, none nearer than this to one that is good, or right beside one that isn't (m). */
const TRIES = 60, APART = 0.25, BESIDE = 0.15;
/** Of the things that lie closest together, it has to get at one of so many. */
const CLOSE = 4;
/** An answer takes the planner no more moments to think than this. */
const THINKS = 10_000;

/** Only these lie about on the stage. */
function lay(plant: Plant, goods: readonly Good[]): void {
  plant.goods.clear();
  for (const g of goods) plant.goods.set(g.id, g);
  plant.moves++;
}

/** Why it can't bring this from where it is while these lie about, or null. */
function stops(plant: Plant, arm: Arm, { from, to, good, lies, places }: Need, lying: readonly Good[]): string | null {
  lay(plant, lying);
  const planner = new Planner(plant, arm), here = planner.begin({ gap: arm.grip.max }, () => true);
  for (let i = 0; i < THINKS; i++) {
    planner.begins();
    const next = errandFor({ plant, planner, here, left: good, passes: () => true }, { from, to, text: () => '' }, good, lies, places);
    if (next) return 'go' in next ? null : next.text;
  }
  return 'Takes too long to find its way';
}

/** Those that lie closest together. */
const closest = (needs: readonly Need[]): Need[] => [...needs].sort((a, b) => b.beside.length - a.beside.length).slice(0, CLOSE);

/** Why it gets stuck there sooner or later, or null. What stops it at one place comes first at the next, where it may well do so again. */
function fails(plant: Plant, arm: Arm, needs: Need[], close: readonly Need[]): string | null {
  for (const [i, need] of needs.entries()) {
    // What lies beside it where it comes from may be gone before it.
    const why = stops(plant, arm, need, need.there);
    if (!why) continue;
    needs.unshift(...needs.splice(i, 1));
    return why;
  }
  let first: string | null = null;
  for (const need of close) {
    first = stops(plant, arm, need, need.beside);
    if (!first) break;
  }
  return first;
}

/** Whether one that has the right tool gets stuck where it stands, sooner or later, on a stage where nothing else moves. */
export const getsStuck = (plant: Plant, { arm }: Seeker, needs: readonly Need[]): boolean => !needs.some(({ good }) => unfit(arm, good)) && !!fails(plant, arm, [...needs], closest(needs));

/** That there is no place from where it gets to all of them. */
export function tooFar(layout: Layout, needs: readonly Need[]): string {
  const all = [...new Set(needs.flatMap(({ from, to }) => [from, to]))].map((id) => nameOf(layout, id));
  return `Can’t reach ${all.slice(0, -1).join(', ')} and ${all.at(-1)} from one place`;
}

/** One after the other, about the quickest first; at the end, why there was none. `goes` puts it at a place, on a stage where nothing else moves; none is right beside one of the `bad` ones. */
export function* find(plant: Plant, seeker: Seeker, needs: readonly Need[], floor: Floor, given: Place, goes: (to: Place) => void, bad: readonly Place[] = []): Generator<Place, string> {
  const { arm } = seeker, no = needs.map(({ good }) => unfit(arm, good)).find(Boolean);
  if (no) return no;
  const { places, gets } = placesFor(seeker, needs, floor, given), all = [...needs], close = closest(needs), tried: (Place & { apart: number })[] = bad.map((place) => ({ ...place, apart: BESIDE })), whys = new Map<string, number>();
  for (const place of places) {
    const { at, stand } = place;
    if (tried.length >= TRIES) break;
    if (tried.some((o) => Math.hypot(o.at.x - at.x, o.at.y - at.y) < o.apart && Math.abs(o.stand - stand) < o.apart)) continue;
    goes({ at, stand });
    const why = fails(plant, arm, all, close);
    tried.push({ at, stand, apart: why ? BESIDE : APART });
    if (!why) yield { at, stand };
    // Why it can't work where it happens to stand says little.
    else if (place !== given) whys.set(why, (whys.get(why) ?? 0) + 1);
  }
  const [why] = [...whys].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (why) return why.startsWith('Can’t reach') ? `${why} from where it reaches the rest` : why;
  return gets ? 'There is no room for it where it could do that' : tooFar(plant.layout, needs);
}
