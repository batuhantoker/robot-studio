/** What has a row in the column, and what a robot's row tells. */
import { lines } from '../../../core/site/edit/lines';
import type { Layout, Placed } from '../../../core/site/layout';
import type { Say } from '../../../core/site/run/behaviour';
import { modeInfo } from '../../shell/modes';
import type { Doing } from '../../stage/scene-robots/controls';

export interface Flow {
  title: string;
  ids: string[];
}

/** Parts come or go there, meet or part ways, or are worked on. A conveyor that only carries has nothing to tell. */
const tells = ({ kind, ports }: Placed): boolean => !!kind.runs && (kind.group === 'machines' || ports.length !== 2);

/** The rows of a stage, line by line and each the way parts go; last what stands on its own. */
export function flowsOf(layout: Layout): Flow[] {
  const all = lines(layout), alone = all.filter((ids) => ids.length < 2).flat();
  const flows = all.filter((ids) => ids.length > 1).map((ids, i) => ({ title: i ? `Line ${i + 1}` : 'Line', ids }));
  return [...flows, { title: 'On their own', ids: alone }].map(({ title, ids }) => ({ title, ids: ids.filter((id) => tells(layout.items.get(id)!)) })).filter(({ ids }) => ids.length);
}

/** The robot in control is told by the mode it is in, and does nothing while the stage is built. */
export function robotSays(doing: Doing | null): Say {
  if (doing?.plays) return { state: 'works', text: doing.label };
  return { state: 'waits', text: !doing || doing.label === modeInfo('stage').label ? 'Holds its pose' : doing.label };
}
