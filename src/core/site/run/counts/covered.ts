/** What to say about parts that robots go all over: nobody does, too much of them is left out, or what takes the time. */
import { DONE, type Does } from '../../surface/finishes';
import type { Work } from '../../surface/work';
import type { Plant } from '../plant';
import { duration } from './duration';
import type { Verdict } from './verdict';

/** Less of a part than this is too little; and before one has been through, when it is known only so well. */
export const ENOUGH = 0.95;
const ABOUT = 0.9, UNSURE = 0.08;

/** The things that hold such parts. */
export const holders = ({ layout: { items } }: Pick<Plant, 'layout'>): string[] => [...items].filter(([, p]) => p.kind.surface).map(([id]) => id);

/** The robots that are there for them. */
export const finishers = ({ layout: { items, site: { robots = [] } } }: Pick<Plant, 'layout'>): string[] => robots.filter((r) => items.get(String(r.set?.on))?.kind.surface).map((r) => r.key);

/** What came of the last part that was done with there; null before that, and where none are worked on. */
export const lastOn = (plant: Plant, id: string): Work['last'] => (plant.layout.items.get(id)?.kind.surface ? (plant.memory(id) as Work).last : null);

const lastOf = (plant: Plant) => holders(plant).flatMap((id) => { const last = lastOn(plant, id); return last ? [{ id, ...last }] : []; });

/** Where too little of a part gets done: as it was with the last one, or as it will be from where the robots stand now. */
function short(plant: Plant, id: string): { id: string; does: Does; share: number; about: string }[] {
  const past = lastOn(plant, id)?.past ?? [], next = plant.team.gets(id), isNow = past.every((d) => next.every((n) => n.does !== d.does || Math.abs(n.share - d.share) < UNSURE));
  const [all, least, about] = past.length && isNow ? [past, ENOUGH, ''] : [next, ABOUT, 'about '];
  return all.filter(({ share }) => share < least).map(({ does, share }) => ({ id, does, share, about }));
}

/** One where nobody works, or whose parts go before they are done. */
export function lacking(plant: Plant): Verdict | null {
  const { robots = [] } = plant.layout.site, idle = holders(plant).find((id) => !robots.some((r) => r.set?.on === id));
  if (idle) return { words: ['Nobody works on ', { thing: idle }, '. Give a robot a sander, a spray gun or a scanner, and set what it works on.'] };
  const [worst] = holders(plant).flatMap((id) => short(plant, id)).sort((a, b) => a.share - b.share);
  return worst ? { words: [`Only ${worst.about}${Math.floor(100 * worst.share)}% of a part on `, { thing: worst.id }, ` gets ${DONE[worst.does][1]}. Another place or a larger arm may get to more.`] } : null;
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
