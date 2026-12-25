/** People who lack a place to work, or somewhere to take things from or bring them to. */
import { changed } from '../edit/change';
import { employed } from '../edit/landing/work';
import type { Robots } from '../edit/place';
import type { Layout, Placed } from '../layout';
import type { Problem } from './problem';

/** What someone needs and doesn't have: in words, and on the button. */
function lack({ items }: Layout, { kind: { fields }, it: { set } }: Placed): [text: string, label: string] | null {
  const has = (stop: string) => items.has(String(set[stop])), [at, from, to] = ['at', 'from', 'to'].map((stop) => fields[stop]?.type === 'item');
  if (at && !has('at')) return [' has no place to work.', 'Find one'];
  // Whoever only looks after a machine needs neither.
  if (at) return has('from') && !has('to') && items.get(String(set.at))!.kind.group === 'machines' && !items.get(String(set.at))!.ports.length ? [' has nowhere to put finished parts.', 'Find a place'] : null;
  if (from && !has('from')) return [' has nothing to take things from.', 'Find one'];
  return to && !has('to') ? [' has nowhere to bring things.', 'Find one'] : null;
}

export function idle(layout: Layout, robots: Robots): Problem[] {
  return [...layout.items.values()].flatMap((p): Problem[] => {
    const lacks = p.kind.group === 'people' ? lack(layout, p) : null, { id, at } = p.item;
    if (!lacks) return [];
    const { set } = employed(layout, robots, p.kind, at, [], p.item);
    return [{
      id: `work:${id}`, level: 'care', words: [{ id }, lacks[0]],
      ...(Object.entries(set).some(([k, v]) => p.it.set[k] !== v) && { label: lacks[1], tries: [() => changed(layout.site, id, { set })] }),
    }];
  });
}
