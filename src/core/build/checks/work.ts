/** What the purpose of a robot asks for beyond lifting: an arm strong enough to press on the part, and the tool for it. */
import { care, stop } from './answer';
import type { Finding, Loadout } from './types';
import { capital, newtons } from './words';

/** An arm that lifts `limit`, and has to press with its load instead. */
export function pressing({ tool, load, work, names: { arm } }: Loadout, limit: number): Finding | null {
  const [least, most] = work!.push!, left = limit - tool.kg, gram = 1e-3;
  if (Math.max(load, least) <= left + gram) return null;
  const range = `${newtons(least).replace(' N', '')} to ${newtons(most)}`;
  return stop('arm', `Can't push ${newtons(load)}`, `${capital(work!.doing)} pushes with ${range}; the ${arm} has ${newtons(left, true)} left beside its tool.`);
}

export function toolForWork({ work }: Loadout): Finding | null {
  if (!work?.tool) return null;
  const { doing, tool: { takes, has } } = work;
  return care('tool', 'Not the tool for it', `${capital(doing)} takes ${takes}; this robot has ${has}.`);
}
