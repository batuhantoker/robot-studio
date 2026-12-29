/** What has a row in the column. */
import type { Layout, Placed } from '../../../core/site/layout';
import { isMachine } from '../../../core/site/run/counts/leads';
import { type Group, linesOf } from '../list/groups';

/** Parts come or go there, meet or part ways, or are worked on. A conveyor that only carries has nothing to tell. */
const tells = (p: Placed): boolean => !!p.kind.runs && (isMachine(p) || p.ports.length !== 2);

/** The rows of a stage, line by line and each the way parts go; last what stands on its own. */
export const flowsOf = (layout: Layout): Group[] =>
  linesOf(layout).map(({ title, ids }) => ({ title, ids: ids.filter((id) => tells(layout.items.get(id)!)) })).filter(({ ids }) => ids.length);
