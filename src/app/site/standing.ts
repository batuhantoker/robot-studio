/** Where things and people are at this moment: people walk on from where the site has them. */
import { changed } from '../../core/site/edit/change';
import { type Layout, layout } from '../../core/site/layout';
import type { Plant } from '../../core/site/run/plant';
import { solidsNow } from '../../core/site/run/shape';
import type { Standing } from '../../core/site/solids';
import type { Spot } from '../../core/site/types';

/** Someone who walks, where they are now; undefined for everything that stands. */
function walkedTo(plant: Plant, id: string): Spot | undefined {
  const at = plant.layout.items.get(id)?.kind.group === 'people' ? solidsNow(plant, id)[0]?.at : undefined;
  return at && { x: at.x, y: at.y, yaw: at.yaw };
}

export function itemNow(plant: Plant, id: string): Standing | null {
  const p = plant.layout.items.get(id), at = walkedTo(plant, id);
  return p ? { at: at ?? p.item.at, solids: at ? solidsNow(plant, id) : p.solids } : null;
}

/** How all is laid out, with the people among these where they are; a round that is laid out stays as it is. */
export function laidNow(plant: Plant, ids: readonly string[]): Layout {
  const site = ids.reduce((s, id) => { const at = plant.layout.items.get(id)?.it.path.length ? undefined : walkedTo(plant, id); return at ? changed(s, id, { at }) : s; }, plant.layout.site);
  return site === plant.layout.site ? plant.layout : layout(site);
}
