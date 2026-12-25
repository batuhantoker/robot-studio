/** Things that have been left outside the hall. */
import { freed } from '../edit/copy';
import { joined } from '../edit/lines/joined';
import { type Robots, indoors } from '../edit/place';
import type { Layout } from '../layout';
import { overlap } from '../solids';
import type { Problem } from './problem';

/** Those that stand wholly outside with everything they are joined to; a line may lead out through a wall. */
export function outside(layout: Layout, robots: Robots): Problem[] {
  const room = indoors(layout);
  if (!room) return [];
  const floor = { ...room, size: [room.size[0], room.size[1], 1e3] as const } as typeof room, out = new Set<string>(), seen = new Set<string>();
  for (const [id, { kind }] of layout.items) {
    if (seen.has(id) || kind.group === 'people' || kind.wall || kind.single) continue;
    const line = [...joined(layout, [id])];
    line.forEach((o) => seen.add(o));
    if (!line.some((o) => layout.items.get(o)!.solids.some((s) => overlap({ ...s, mark: undefined }, floor) > 0))) out.add(id);
  }
  return [...out].map((id) => ({ id: `outside:${id}`, level: 'care', words: [{ id }, ' stands outside the hall.'], label: 'Bring it in', tries: [() => freed(layout, id, robots)] }));
}
