/** Test arms that work at a place of a line, each of which can be put elsewhere. */
import { rodrigues } from '@/core/math/linear/mat3';
import { onStage } from '@/core/site/edit/place';
import type { Grip } from '@/core/site/robots/arm/types';
import type { Crew } from '@/core/site/robots/spot/line/scene';
import type { Hand } from '@/core/site/robots/spot/line/setup';
import { standSolids } from '@/core/site/robots/stand';
import type { Covers } from '@/core/site/surface/finishes';
import { BOLTS, FITS, WELDS } from '@/core/site/surface/tools';
import type { Placement, Site } from '@/core/site/types';
import { bigArm } from './big';

const FOOT = { x: 0, y: 0, wide: 0.5 };

/** A gripper, or what goes over things. */
type Tool = Grip | Covers;
const isGrip = (tool: object): tool is Grip => 'max' in tool;

/** As it stands on a site: with a gun that welds, or with that tool. */
export function handAt({ key, at, set }: Placement, tool?: Tool): Hand {
  let high = Number(set?.stand ?? 0);
  return {
    key, arm: tool && !isGrip(tool) ? bigArm(at, high, tool) : bigArm(at, high, undefined, tool), foot: FOOT, up: 0, bolted: true, speed: 1,
    stands({ at: { x, y, yaw }, stand }) { high = stand; return { R: rodrigues([0, 0, 1], yaw), p: [x, y, stand] }; },
    body: (to) => ({ id: key, x: to.x, y: to.y, r: 0.5, solids: onStage(to, standSolids(FOOT, high)) }),
  };
}

/** All who work there, with the same tool or each with the one it has by its key; the other robots only stand on the stage. */
export function crewOf({ robots = [] }: Site, tools?: Tool | Readonly<Record<string, Tool>>, on = 'station-1'): Crew {
  const toolOf = (key: string): Tool | undefined => (tools && ('max' in tools || 'does' in tools) ? (tools as Tool) : (tools as Record<string, Tool> | undefined)?.[key]), hands = robots.map((r) => handAt(r, toolOf(r.key))), isThere = (h: Hand) => robots.find((r) => r.key === h.key)!.set?.on === on;
  return { on, hands: hands.filter(isThere), others: hands.filter((h) => !isThere(h)), wears: (key) => { const tool = toolOf(key); return !tool ? WELDS : !isGrip(tool) ? tool : tool.bolts ? BOLTS : FITS; } };
}
