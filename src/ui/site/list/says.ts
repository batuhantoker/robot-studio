/** What a row tells at its right end: how a thing or robot is doing, or its size where that is no news. */
import type { Placed } from '../../../core/site/layout';
import type { State } from '../../../core/site/run/behaviour';
import type { Plant } from '../../../core/site/run/plant';
import { modeInfo } from '../../shell/modes';
import type { SceneControls } from '../../stage/scene-robots/controls';
import { sizeOf } from './size';

export interface Told {
  text: string;
  /** Shown as a dot before it. */
  state?: State;
}

/** Belts carry and gates open and shut all the time: only what holds them up is news. */
const isQuiet = ({ kind, ports }: Placed): boolean => kind.group === 'building' || (kind.group === 'belts' && ports.length > 1);

export function thingSays(plant: Pick<Plant, 'layout' | 'says'>, id: string): Told {
  const thing = plant.layout.items.get(id), said = thing && plant.says(id);
  if (!thing) return { text: '' };
  return said && (said.state === 'blocked' || !isQuiet(thing)) ? said : { text: sizeOf(thing) };
}

export function robotSays({ doing }: Pick<SceneControls, 'doing'>, key: string): Told {
  const now = doing(key);
  if (now?.plays) return { text: now.label, state: 'works' };
  // One in control answers with its mode, which plays nothing here; any other word is about a robot that isn't there yet.
  return { text: !now || now.label === modeInfo('stage').label ? 'Holds its pose' : now.label };
}
