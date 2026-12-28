/** The robots that do a purpose, as cards: what each lifts or presses with, how far it gets, and when to take it. */
import { checkBuild } from '../../../core/build/checks/check';
import { kg, newtons } from '../../../core/build/checks/words';
import { type Part, loadoutOf } from '../../../core/build/choices';
import { recipeText } from '../../../core/build/link';
import type { RobotBuild } from '../../../core/build/recipe';
import { offersFor } from '../../../core/purpose/offers';
import { PURPOSES, type PurposeId } from '../../../core/purpose/table';
import { EFFECTOR_KINDS } from '../../../core/robot/effectors/kinds';
import type { Catalog } from '../catalog';
import { buildTitle, shortTitle } from '../entries';
import { type PartCard, partCards, partsInfo } from './parts';

export interface RobotCard {
  /** Its recipe, or its id in the library when it comes complete. */
  id: string;
  name: string;
  /** What is at its end, or that it comes complete. */
  detail: string;
  says: string;
  figures: string[];
  /** Null for a robot that comes complete. */
  build: RobotBuild | null;
  /** Where on the base the arm stands: from the middle of the robot, as a share of its length. */
  ahead: number;
  parts: Record<Part, PartCard> | null;
  tags: string[];
}

const metres = (m: number) => `Reaches ${m.toFixed(2)} m`;

function builtCard(build: RobotBuild, says: string, catalog: Catalog | null): RobotCard {
  const parts = partCards(build, catalog), l = loadoutOf(build, partsInfo(catalog))!, [front, back] = l.base.deck.span, { pushes, tools } = PURPOSES[build.purpose!], isFree = !build.tool && tools.includes('flange');
  // Beside a tool that runs, the load is only room for its hose: how high it gets says more.
  const holds = isFree || EFFECTOR_KINDS[tools[0]].grips, reach = metres(l.arm.foot.reach);
  const figures = pushes ? [`Pushes ${newtons(build.load)}`, reach] : holds ? [`Lifts ${kg(build.load)}`, reach] : [reach, `${checkBuild(l).figures.top.toFixed(1)} m high`];
  return { id: recipeText(build), name: buildTitle(build, catalog), detail: isFree ? 'Free end for a camera' : parts.tool.name, says, figures, build, ahead: (build.at.x - (front - back) / 2) / (front + back), parts, tags: [] };
}

/** Only those the library has: the published one leaves out what may not be passed on. */
export function robotsFor(id: PurposeId, catalog: Catalog | null): RobotCard[] {
  const find = (robot: string) => catalog?.robots.find((r) => r.id === robot);
  return offersFor(id).flatMap((o): RobotCard[] => {
    if ('build' in o) return find(o.build.base) && find(o.build.arm) ? [builtCard(o.build, o.says, catalog)] : [];
    const robot = find(o.robot);
    if (!robot) return [];
    const figures = [o.lifts.is === null ? 'Lift not stated' : `Lifts ${kg(o.lifts.is)}`, o.reaches.is === null ? 'Reach not stated' : metres(o.reaches.is)];
    return [{ id: `cad:${robot.id}`, name: shortTitle(robot), detail: 'Comes complete', says: o.says, figures, build: null, ahead: 0, parts: null, tags: robot.tags ?? [] }];
  });
}
