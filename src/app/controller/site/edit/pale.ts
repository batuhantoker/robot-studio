/** What would be new on the stage, for showing it pale before it is there. */
import { type Layout, type Placed, layout as laidOut } from '../../../../core/site/layout';
import type { Site } from '../../../../core/site/types';

/** The things of `site` that aren't in `now`, or are longer, turned or elsewhere there. */
export function ghostOf(now: Layout, site: Site): Placed[] {
  const here = new Set(now.site.items);
  return [...laidOut(site).items.values()].filter((p) => !here.has(p.item));
}
