/** Places for a robot to do its job from: those where it finds its way to everything and back. */
import type { Good } from '../../goods';
import type { Layout } from '../../layout';
import { nameOf } from '../../people/jobs/words';
import type { Plant } from '../../run/plant';
import type { Arm, Stop } from '../arm/types';
import { type Errand, errandFor } from '../work/errand';
import { Planner } from '../work/planner';
import { unfit } from '../work/why';
import type { Floor } from './floor';
import { type Place, type Seeker, placesFor } from './look';
import type { Need } from './needs';

export interface Fit extends Place {
  /** There and back, on the average (s). */
  takes: number;
}

/** So many places are tried, none nearer than this to one that is good, or right beside one that isn't (m). */
const TRIES = 60, APART = 0.25, BESIDE = 0.15;
/** Of the things it brings, so many are tried at a place of each: the furthest, the most hemmed in and the nearest. */
const SOME = 4;
/** An answer takes the planner no more moments to think than this. */
const THINKS = 10_000;

function some(needs: readonly Need[], [x, y]: readonly number[]): Need[] {
  const off = ({ lies, places: [at] }: Need) => Math.max(...[lies, at].map((p) => Math.hypot(p.x - x, p.y - y, p.z))), far = [...needs].sort((a, b) => off(b) - off(a));
  return [...new Set([...far.slice(0, SOME), ...[...needs].sort((a, b) => b.beside.length - a.beside.length).slice(0, SOME), ...far.slice(-SOME)])];
}

/** Only these lie about on the stage. */
function lay(plant: Plant, goods: readonly Good[]): void {
  plant.goods.clear();
  for (const g of goods) plant.goods.set(g.id, g);
  plant.moves++;
}

/** How it brings this from where it is, or why it can't. */
function brings(plant: Plant, planner: Planner, { from, to, good, lies, places }: Need, here: Stop): Errand | string {
  for (let i = 0; i < THINKS; i++) {
    planner.begins();
    const next = errandFor({ plant, planner, here, left: good, passes: () => true }, { from, to, text: () => '' }, good, lies, places);
    if (next) return 'go' in next ? next : next.text;
  }
  return 'Takes too long to find its way';
}

/** How long it takes there and back, or what is in the way. */
function trips(plant: Plant, arm: Arm, needs: readonly Need[]): number | string {
  let time = 0, times = 0;
  for (const need of some(needs, arm.base.p)) {
    lay(plant, need.beside);
    const planner = new Planner(plant, arm), first = brings(plant, planner, need, planner.begin({ gap: arm.grip.max }, () => true));
    if (typeof first === 'string') return first;
    // The next one lies about where this one lay.
    const next = brings(plant, planner, need, first.put);
    if (typeof next === 'string') return next;
    time += need.times * (next.go.time + planner.trip(next.pick, next.put, { held: next, gap: next.hold.gap })!.time);
    times += need.times;
  }
  return time / times;
}

/** That there is no place from where it gets to all of them. */
export function tooFar(layout: Layout, needs: readonly Need[]): string {
  const all = [...new Set(needs.flatMap(({ from, to }) => [from, to]))].map((id) => nameOf(layout, id));
  return `Can’t reach ${all.slice(0, -1).join(', ')} and ${all.at(-1)} from one place`;
}

/** One after the other, about the quickest first; at the end, why there was none. `goes` puts it at a place, on a stage where nothing else moves. */
export function* find(plant: Plant, seeker: Seeker, needs: readonly Need[], floor: Floor, given: Place, goes: (to: Place) => void): Generator<Fit, string> {
  const { arm } = seeker, no = needs.map(({ good }) => unfit(arm, good)).find(Boolean);
  if (no) return no;
  const { places, gets } = placesFor(seeker, needs, floor, given), tried: (Place & { apart: number })[] = [], whys = new Map<string, number>();
  for (const place of places) {
    const { at, stand } = place;
    if (tried.length >= TRIES) break;
    if (tried.some((o) => Math.hypot(o.at.x - at.x, o.at.y - at.y) < o.apart && Math.abs(o.stand - stand) < o.apart)) continue;
    goes({ at, stand });
    const takes = trips(plant, arm, needs);
    tried.push({ at, stand, apart: typeof takes === 'string' ? BESIDE : APART });
    if (typeof takes !== 'string') yield { at, stand, takes };
    // Why it can't work where it happens to stand says little.
    else if (place !== given) whys.set(takes, (whys.get(takes) ?? 0) + 1);
  }
  const [why] = [...whys].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (why) return why.startsWith('Can’t reach') ? `${why} from where it reaches the rest` : why;
  return gets ? 'There is no room for it where it could do that' : tooFar(plant.layout, needs);
}
