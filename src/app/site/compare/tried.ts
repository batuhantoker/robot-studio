/** Another arm in the place of a robot on a stage: where it would stand, what the stage makes with it then, and what it costs. */
import { partsOf, totalOf } from '../../../core/cost/robot';
import type { Part, Total } from '../../../core/cost/types';
import type { EffectorKind } from '../../../core/robot/schema/types';
import { placed } from '../../../core/site/edit/change';
import { CAD } from '../../../core/site/file/write';
import { layout } from '../../../core/site/layout';
import type { Place } from '../../../core/site/robots/spot/look';
import type { Need } from '../../../core/site/robots/spot/needs';
import type { Site } from '../../../core/site/types';
import { cadTitle } from '../../library/entries';
import type { Shelf } from '../trial/open';
import { type Result, trial } from '../trial/run';
import { movedTo, spotFor } from '../trial/spot';
import { ruledOut } from './ahead';
import { boughtFor } from './arms';
import { doneOver, overOf, ruledOver } from './over';

export interface Attempt {
  site: Site;
  /** The place of the robot whose job it is to do. */
  key: string;
  /** By its id in the catalogue, and what it wears. */
  arm: string;
  tool: EffectorKind;
  /** What a job asks for that brings things from place to place: the same for all of them. */
  needs: Need[];
  minutes: number;
}

interface Named {
  arm: string;
  title: string;
}

export interface Able extends Named {
  place: Place;
  /** Parts an hour from the stage, or what the robot brings where none leave it. */
  rate: number;
  /** The share of a part that it gets done, where it goes all over one. */
  gets?: number;
  /** The share of its time that it is at work. */
  works: number;
  /** What sets the pace then, or is missing; where it goes all over a part, what takes the time with that. */
  verdict: string;
  parts: Part[];
  cost: Total;
}

export interface Unable extends Named {
  why: string;
}

export type Tried = Able | Unable;

export const isAble = (t: Tried): t is Able => !('why' in t);

/** The same stage with another arm there. */
export const withArm = (site: Site, key: string, arm: string, tool: EffectorKind): Site =>
  ({ ...site, robots: site.robots!.map((r) => (r.key === key ? placed({ ...r, entry: `${CAD}${arm}` }, { ...r.set, tool }) : r)) });

/** What keeps the robot from its job although there was a place for it. */
export function trouble({ robots, touches }: Pick<Result, 'robots' | 'touches'>, key: string): string | null {
  const did = robots.find((r) => r.id === key)!, hit = touches.find((t) => t.robot === did.name);
  if (hit) return `Touches ${hit.touches} with its ${hit.part}`;
  return did.stuck ? did.says : null;
}

export async function tried({ site, key, arm, tool, needs, minutes }: Attempt, shelf: Shelf): Promise<Tried> {
  const title = cadTitle(shelf.robots.find((r) => r.id === arm)!), its = withArm(site, key, arm, tool), over = overOf(site, key, tool), place = (over ? ruledOver(arm, tool, over) : ruledOut(layout(site), arm, tool, needs)) || await spotFor(its, key, shelf, { needs });
  if (typeof place === 'string') return { arm, title, why: place };
  const result = await trial(movedTo(its, key, place), shelf, { minutes, ...(over ? { until: over.id } : { only: [key] }) }), { rate, went, verdict } = result, { parts: brought, works } = result.robots.find((r) => r.id === key)!;
  const did = trouble(result, key) ?? (over ? doneOver(result, over) : { rate: went ? rate : (60 * brought) / minutes, verdict });
  if (typeof did === 'string') return { arm, title, why: did };
  const parts = partsOf({ arm, title, tool: boughtFor(arm, tool), stand: place.stand });
  return { arm, title, place, ...did, works, parts, cost: totalOf(parts) };
}
