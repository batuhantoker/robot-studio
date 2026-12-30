/** What to say about parts that robots go all over, and about cars: nobody works on them, too much is left out, or what takes the time. */
import { partOf } from '../../products/all';
import type { Lack } from '../../robots/gets';
import { broughtBy } from '../../robots/line/fit/shares';
import { DONE } from '../../surface/finishes';
import type { Work } from '../../surface/work';
import type { Plant } from '../plant';
import { duration } from './duration';
import type { Verdict, Word } from './verdict';

/** Less of a part than this is too little; and before one has been through, when it is known only so well. */
export const ENOUGH = 0.95;
const ABOUT = 0.9, UNSURE = 0.08;

/** The things that hold such parts. */
export const holders = ({ layout: { items } }: Pick<Plant, 'layout'>): string[] => [...items].filter(([, p]) => p.kind.surface).map(([id]) => id);

/** The places where cars stop to be worked on. */
const places = ({ layout: { items } }: Pick<Plant, 'layout'>): string[] => [...items].filter(([, p]) => p.kind.cars).map(([id]) => id);

/** The robots that are there for either. */
export const finishers = ({ layout: { items, site: { robots = [] } } }: Pick<Plant, 'layout'>): string[] =>
  robots.filter((r) => { const kind = items.get(String(r.set?.on))?.kind; return kind?.surface || kind?.cars; }).map((r) => r.key);

/** What came of the last part that was done with there; null before that, and where none are worked on. */
export const lastOn = (plant: Plant, id: string): Work['last'] => (plant.layout.items.get(id)?.kind.surface ? (plant.memory(id) as Work).last : null);

const lastOf = (plant: Plant) => holders(plant).flatMap((id) => { const last = lastOn(plant, id); return last ? [{ id, ...last }] : []; });

/** What is left out, for all to read, and how much gets done. */
interface Short {
  share: number;
  words: Word[];
  lacks?: Lack;
}

const HELPS = 'Another place or a larger arm may get to more.', NEEDS: Record<Lack, string> = {
  nozzle: 'Glass needs a glue nozzle near the robot.', bolts: 'Wheels need a robot with a wheel gripper.', cups: 'Panels need a robot with a panel gripper.',
};

const percent = (share: number): string => `${Math.floor(100 * share)}%`;

/** Where too little of a part gets done: as it was with the last one, or as it will be from where the robots stand now. */
function short(plant: Plant, id: string): Short[] {
  const past = lastOn(plant, id)?.past ?? [], next = plant.team.gets(id), isNow = past.every((d) => next.every((n) => n.does !== d.does || Math.abs(n.share - d.share) < UNSURE));
  const [all, least, about] = past.length && isNow ? [past, ENOUGH, ''] : [next, ABOUT, 'about '];
  return all.filter(({ share }) => share < least).map(({ does, share }) => ({ share, words: [`Only ${about}${percent(share)} of a part on `, { thing: id }, ` gets ${DONE[does][1]}.`] }));
}

/** On a car every spot, stroke and panel counts. */
function shortOnCars(plant: Plant, id: string): Short[] {
  return plant.team.gets(id).filter(({ share }) => share < 1).map(({ does, share, of, lacks }) => ({
    share, lacks, words: does === 'fit' ? [`Only ${Math.round(share * of)} of ${of} pieces get onto a car on `, { thing: id }, '.'] : [`Only ${percent(share)} of a car on `, { thing: id }, ` gets ${DONE[does][1]}.`],
  }));
}

/** Panels for cars that no robot takes. */
function untaken({ layout, layout: { items, site: { robots = [] } } }: Plant): Verdict | null {
  const id = [...items.keys()].find((k) => broughtBy(layout, k).length && !robots.some((r) => r.set?.from === k));
  return id ? { words: ['Nobody takes from ', { thing: id }, `. Give a robot a ${broughtBy(layout, id).some((what) => partOf(what).by === 'bolts') ? 'wheel' : 'panel'} gripper, and set what it takes from.`] } : null;
}

/** One where nobody works, or whose parts or cars go before they are done. */
export function lacking(plant: Plant): Verdict | null {
  const { robots = [] } = plant.layout.site, isIdle = (id: string) => !robots.some((r) => r.set?.on === id), cars = places(plant), nobody = (thing: string, tools: string): Verdict => ({ words: ['Nobody works on ', { thing }, `. Give a robot ${tools}, and set what it works on.`] });
  const idle = holders(plant).find(isIdle);
  if (idle) return nobody(idle, 'a sander, a spray gun or a scanner');
  if (cars.length && cars.every(isIdle)) return nobody(cars[0], 'a spot welding gun, a panel gripper or a spray gun');
  const left = untaken(plant);
  if (left) return left;
  const [worst] = [...holders(plant).flatMap((id) => short(plant, id)), ...cars.flatMap((id) => shortOnCars(plant, id))].sort((a, b) => a.share - b.share);
  return worst ? { words: [...worst.words.slice(0, -1), `${worst.words.at(-1)} ${worst.lacks ? NEEDS[worst.lacks] : HELPS}`] } : null;
}

/** "81 s a part, 66 s of it for painting." */
export function timeFor({ took, past }: NonNullable<Work['last']>): string {
  const jobs = past.map((d) => ({ what: DONE[d.does][0].toLowerCase(), took: d.took })), changes = { what: 'changing parts', took: took - jobs.reduce((sum, j) => sum + j.took, 0) };
  const [most] = [...jobs, changes].sort((a, b) => b.took - a.took);
  return `${duration(took)} a part, ${duration(most.took)} of it for ${most.what}.`;
}

/** Where the time goes, on the slowest of them. */
export function taking(plant: Plant): Verdict {
  const all = lastOf(plant).sort((a, b) => b.took - a.took), [slowest] = all;
  return { words: slowest ? [{ thing: slowest.id }, ` ${all.length > 1 ? 'is the slowest: ' : 'takes '}${timeFor(slowest)}`] : ['The first part is being worked on.'] };
}
