/** How a thing or a robot is doing, in the same words and with the same dot wherever it is told. */
import type { Placed } from '../../core/site/layout';
import type { State } from '../../core/site/run/behaviour';
import type { Plant } from '../../core/site/run/plant';
import { modeInfo } from '../shell/modes';
import type { Doing } from '../stage/scene-robots/controls';
import { sizeOf } from './list/size';

export interface Told {
  text: string;
  /** Shown as a dot before it. */
  state?: State;
}

const DOT: Readonly<Record<State, string>> = { works: ' go', waits: '', blocked: ' wait', off: ' off' };
export const dotOf = (state?: State): string => `site-dot${state ? DOT[state] : ''}`;

/** Belts carry and gates open and shut all the time: only what holds them up is news. */
const isQuiet = ({ kind, ports }: Placed): boolean => kind.group === 'building' || (kind.group === 'belts' && ports.length > 1);

/** What the row of a thing tells at its right end: its size where how it is doing is no news. */
export function thingSays(plant: Pick<Plant, 'layout' | 'says'>, id: string): Told {
  const thing = plant.layout.items.get(id), said = thing && plant.says(id);
  if (!thing) return { text: '' };
  return said && (said.state === 'blocked' || !isQuiet(thing)) ? said : { text: sizeOf(thing) };
}

export function robotSays(now: Doing | null): Told {
  if (now?.plays) return { text: now.label, state: now.state ?? 'works' };
  // One in control answers with its mode, which plays nothing here; any other word is about a robot that isn't there yet.
  return { text: !now || now.label === modeInfo('stage').label ? 'Holds its pose' : now.label };
}
