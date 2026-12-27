/** Why an arm can't do a job, as far as that shows before it is loaded: by what its tool holds, what it lifts and how far it gets. */
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { buildRig } from '../../../cad/assembly/mjcf/tool';
import { MaterialSet } from '../../../cad/materials/library';
import { outAt } from '../../../core/build/checks/reach';
import { armPart } from '../../../core/build/parts/table';
import type { EffectorKind } from '../../../core/robot/schema/types';
import { GOODS, type GoodKind } from '../../../core/site/goods';
import type { Layout } from '../../../core/site/layout';
import { holdsFor } from '../../../core/site/robots/arm/holds';
import type { Grip } from '../../../core/site/robots/arm/types';
import { tooFar } from '../../../core/site/robots/spot/find';
import { HIGH } from '../../../core/site/robots/spot/look';
import type { Need } from '../../../core/site/robots/spot/needs';
import { unfit } from '../../../core/site/robots/work/errand';
import { toolWeight } from '../../library/builder/tool-weight';

/** Places so far apart are looked at (m). What is known of an arm's reach is good to about this, up and out (m). */
const STEP = 0.1, UP = 0.05, OUT = 0.1;

type Point = readonly [x: number, y: number, z: number];

function gripOf(arm: string, tool: EffectorKind): Grip {
  const mats = new MaterialSet(), rig = buildRig(tool, armFit(arm)!.size, mats);
  mats.dispose();
  return { ...rig.grip!, takes: rig.grip!.takes, onlySteel: tool === 'magnet' };
}

/** Whether there is a place, on a stand or not, from where the flange gets over one of each of these. */
function getsTo(arm: string, long: number, all: readonly (readonly Point[])[]): boolean {
  const { down } = armPart(arm)!.foot, span = (k: 0 | 1) => [Math.min(...all.flat().map((p) => p[k])), Math.max(...all.flat().map((p) => p[k]))], [[x0, x1], [y0, y1]] = [span(0), span(1)];
  for (let stand = 0; stand <= HIGH; stand += STEP) {
    const outs = all.map((ps) => ps.map(([, , z]) => Math.max(...[-UP, 0, UP].map((by) => outAt(down, z + long - stand + by) ?? -Infinity)) + OUT));
    for (let x = x0; x <= x1 + STEP; x += STEP) for (let y = y0; y <= y1 + STEP; y += STEP) {
      if (all.every((ps, i) => ps.some((p, k) => Math.hypot(p[0] - x, p[1] - y) <= outs[i][k]))) return true;
    }
  }
  return false;
}

/** '' where it may be able to. */
export function ruledOut(layout: Layout, arm: string, tool: EffectorKind, needs: readonly Need[]): string {
  const part = armPart(arm), payload = part?.rating?.payload ?? null, { kg, length } = toolWeight(arm, tool), grip = gripOf(arm, tool);
  const no = needs.map(({ good }) => unfit({ grip, lifts: payload && payload - kg }, good)).find(Boolean);
  if (no || !part) return no ?? '';
  const known = new Map<string, Point[]>();
  for (const { good, lies, places, any } of needs) {
    const [{ at: [, , up] }] = holdsFor(grip, good, (GOODS[good.what] as GoodKind).steel);
    for (const ps of [[lies], any ? places : places.slice(0, 1)]) {
      const points = ps.map((p): Point => [p.x, p.y, p.z + up]);
      known.set(points[0].map((v) => v.toFixed(2)).join(), points);
    }
  }
  return getsTo(arm, length, [...known.values()]) ? '' : tooFar(layout, needs);
}
