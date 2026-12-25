/** What is picked on the stage: one thing, a robot, or several at once. */
import { called } from '../../../core/site/edit/change';
import type { Placed } from '../../../core/site/layout';
import type { SceneRobotView } from '../../stage/scene-robots/controls';
import type { Desk } from '../desk';

export interface Picked {
  ids: readonly string[];
  /** Its name, or how many they are. */
  name: string;
  /** What it is, when it is the only one. */
  thing?: Placed;
  robot?: SceneRobotView;
}

/** A piece of the panel. It is made once and filled in whenever the stage or what is picked changes, so that nothing in it jumps or loses the focus. */
export interface Part {
  el: HTMLElement;
  update(now: Picked): void;
}

type Seen = { store: Pick<Desk['store'], 'state'>; site: { plant: Pick<Desk['site']['plant'], 'layout'> }; robots: Pick<Desk['robots'], 'robots'> };

export function nameOf({ site, robots }: Seen, id: string): string {
  const thing = site.plant.layout.items.get(id);
  return thing ? called(thing.item) : robots.robots().find((r) => r.key === id)?.name ?? 'Robot';
}

export function pickedOn(desk: Seen): Picked {
  const ids = desk.store.state.picked, [id] = ids;
  if (ids.length !== 1) return { ids, name: `${ids.length} things` };
  return { ids, name: nameOf(desk, id), thing: desk.site.plant.layout.items.get(id), robot: desk.robots.robots().find((r) => r.key === id) };
}
