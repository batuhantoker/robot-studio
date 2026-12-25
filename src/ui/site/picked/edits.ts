/** The arithmetic behind the settings and the buttons, as `core/site/edit` has it. */
import { carried, heldOf } from '../../../core/site/edit/moves/together';
import { carry } from '../../../core/site/edit/snap/grid';
import { withWalls } from '../../../core/site/edit/walls/held';
import { type Layout, end } from '../../../core/site/layout';
import type { Site, Spot } from '../../../core/site/types';

export { adjusted } from '../../../core/site/edit/lines/adjust';
export { copied } from '../../../core/site/edit/copy';
export { FULL } from '../../../core/site/edit/place';
export { mayTurn, turned } from '../../../core/site/edit/moves/turn';

/** A thing or a robot exactly at a spot, off its line if it was in one. What stands in its walls comes along. */
export function putAt(layout: Layout, id: string, at: Spot): Site {
  const [was] = heldOf(layout, [id]);
  return was ? carried(layout, heldOf(layout, withWalls(layout, [id])), carry(was.at, at)) : layout.site;
}

/** Of what is taken out of a line, the piece before the gap: while it is picked, one click on a conveyor closes the gap. */
export function beforeGap({ items, from }: Layout, ids: readonly string[]): string[] {
  const all = ids.flatMap((id) => (items.get(id)?.ports ?? []).flatMap((p) => from.get(end(id, p.id))?.item ?? []));
  return all.filter((id) => !ids.includes(id)).slice(0, 1);
}
