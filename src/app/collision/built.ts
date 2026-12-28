/** What a robot would touch of the stage that is built, by name. */
import { nameOf } from '../../core/site/building/parts/who';
import type { Touch } from '../robots/session';
import type { Studio } from '../studio/studio';
import { scrapes } from './scenery';
import type { Placed } from './stage';

/** Its own stand counts too; nothing does where another setting is shown. */
export function onTheStage({ store, site: { plant }, viewport: { site: { shelf, visible } } }: Studio, robot: Placed): Touch[] {
  const things = visible ? shelf.things?.all() ?? [] : [], isStand = (id: string) => store.state.scene.some((r) => r.key === id);
  return scrapes([{ ...robot, key: '' }], things).map(({ part, id }) => ({ a: part, b: isStand(id) ? 'stand' : nameOf(plant.layout, id), robot: id, dist: -Infinity }));
}

/** What stops the robot in control on its way. While the stage is being built that is told as a problem instead, and work goes on. */
export const inTheWay = (studio: Studio) => (robot: Placed): Touch[] => {
  const { activeKey, mode } = studio.store.state;
  return robot.key === activeKey && mode !== 'stage' ? onTheStage(studio, robot) : [];
};
