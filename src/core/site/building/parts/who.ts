/** What the user reads for someone or something on the site. */
import type { Layout } from '../../layout';

/** By its id: the name it was given or what it is; whoever isn't an item is a robot. */
export function nameOf({ items }: Layout, id: string): string {
  const there = items.get(id), name = there?.item.name ?? there?.kind.label ?? 'A robot';
  return name.length > 24 ? `${name.slice(0, 22).trimEnd()}..` : name;
}
