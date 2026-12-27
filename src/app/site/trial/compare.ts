/** Another arm in the place of a robot on a stage: where it would stand, what the stage makes with it then, and what it costs. */
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { partsOf, totalOf } from '../../../core/cost/robot';
import type { Part, Total } from '../../../core/cost/types';
import { EFFECTOR_KINDS } from '../../../core/robot/effectors/kinds';
import type { EffectorKind } from '../../../core/robot/schema/types';
import { CAD } from '../../../core/site/file/write';
import { layout } from '../../../core/site/layout';
import { WEARS } from '../../../core/site/robots/fields';
import type { Need } from '../../../core/site/robots/spot/needs';
import type { Place } from '../../../core/site/robots/spot/look';
import type { Site } from '../../../core/site/types';
import type { Catalog } from '../../library/catalog';
import { cadTitle } from '../../library/entries';
import { ruledOut } from './ahead';
import { type Result, trial } from './run';
import { movedTo, spotFor } from './spot';

export interface Attempt {
  site: Site;
  /** The place of the robot whose job it is to do. */
  key: string;
  /** By its id in the catalogue, and what it wears. */
  arm: string;
  tool: EffectorKind;
  /** What the job asks for: the same for all of them. */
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
  /** The share of its time that it is at work. */
  works: number;
  /** What sets the pace then, or is missing. */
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
  ({ ...site, robots: site.robots!.map((r) => (r.key === key ? { ...r, entry: `${CAD}${arm}${WEARS}${tool}` } : r)) });

/** What keeps the robot from its job although there was a place for it. */
export function trouble({ robots, touches }: Pick<Result, 'robots' | 'touches'>, key: string): string | null {
  const did = robots.find((r) => r.id === key)!, hit = touches.find((t) => t.robot === did.name);
  if (hit) return `Touches ${hit.touches} with its ${hit.part}`;
  return did.stuck ? did.says : null;
}

export async function tried({ site, key, arm, tool, needs, minutes }: Attempt, catalog: Catalog): Promise<Tried> {
  const title = cadTitle(catalog.robots.find((r) => r.id === arm)!), its = withArm(site, key, arm, tool), place = ruledOut(layout(site), arm, tool, needs) || await spotFor(its, key, catalog, needs);
  if (typeof place === 'string') return { arm, title, why: place };
  const result = await trial(movedTo(its, key, place), catalog, { minutes }), { rate, went, verdict } = result, { parts: brought, works } = result.robots.find((r) => r.id === key)!, why = trouble(result, key);
  if (why) return { arm, title, why };
  const parts = partsOf({ arm, title, tool: { kind: tool, label: EFFECTOR_KINDS[tool].label, size: armFit(arm)!.size }, stand: place.stand });
  return { arm, title, place, rate: went ? rate : (60 * brought) / minutes, works, verdict, parts, cost: totalOf(parts) };
}
