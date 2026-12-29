/** What only shows while a stage runs: who can't get on by themselves, and says why. */
import { called } from '../edit/change';
import type { Robots } from '../edit/place';
import { isSomeone, jobOf } from '../run/counts/leads';
import type { Plant } from '../run/plant';
import { serviceOf } from '../trucks/served';
import type { Problem } from './problem';
import { service } from './service';

/** "Has no place to work" goes on from a name, "A carton hangs too far over the edge" is said by it. */
function after(text: string): string {
  if (/^(Full|Empty)\b/.test(text)) return ` is ${text[0].toLowerCase()}${text.slice(1)}.`;
  if (/^(Has|Can’t|Waits|Finds)\b/.test(text)) return ` ${text[0].toLowerCase()}${text.slice(1)}.`;
  return /^Too (narrow|small|low)\b/.test(text) ? ` is t${text.slice(1)}.` : `: ${text}.`;
}

/** `bodies` are the robots as they stand now, which nothing new may be put into. */
export function stuck(plant: Pick<Plant, 'layout' | 'says'>, bodies: Robots = new Map()): Problem[] {
  const { layout, layout: { items, site: { robots = [] } } } = plant, lacks = (kind?: string) => kind === 'pallet' || (kind === 'truck' && !serviceOf(layout).dock);
  return [...items.keys(), ...robots.map((r) => r.key)].flatMap((id): Problem[] => {
    const said = plant.says(id);
    if (!said || said.state !== 'blocked' || (!isSomeone(items.get(id)) && !said.wrong)) return [];
    const named = Object.values(jobOf(layout, id)).filter((v): v is string => typeof v === 'string' && items.has(v) && said.text.includes(called(items.get(v)!.item)));
    return [{ id: `stuck:${id}`, level: 'care', words: [{ id }, after(said.text)], ...(named.length > 0 && { label: 'Show it', shows: [id, ...named] }), ...(said.elsewhere && { seeks: id }), ...(lacks(items.get(id)?.kind.id) && service(layout, bodies, id)) }];
  });
}
