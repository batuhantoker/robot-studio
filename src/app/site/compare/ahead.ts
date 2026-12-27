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
import { GRID, HIGH } from '../../../core/site/robots/spot/look';
import type { Need } from '../../../core/site/robots/spot/needs';
import { OVER } from '../../../core/site/robots/spot/reach';
import { unfit } from '../../../core/site/robots/work/errand';
import { toolWeight } from '../../library/builder/tool-weight';

/** What is known of an arm's reach is good to about this, up and out (m). */
const UP = 0.05, OUT = 0.02;

type Point = readonly [x: number, y: number, z: number];

function gripOf(arm: string, tool: EffectorKind): Grip {
  const mats = new MaterialSet(), rig = buildRig(tool, armFit(arm)!.size, mats);
  mats.dispose();
  return { ...rig.grip!, takes: rig.grip!.takes, onlySteel: tool === 'magnet' };
}

/** Whether there is a place, on a stand or not, from where the flange gets over one of each of these. */
function getsTo(arm: string, long: number, all: readonly (readonly Point[])[]): boolean {
  const { down } = armPart(arm)!.foot, at = (z: number) => Math.max(...[-UP, 0, UP].map((by) => outAt(down, z + by) ?? -Infinity)) + OUT;
  const steps = (k: 0 | 1) => { const vs = all.flat().map((p) => p[k] * GRID), from = Math.floor(Math.min(...vs)); return Array.from({ length: Math.ceil(Math.max(...vs)) - from + 1 }, (_, i) => (from + i) / GRID); };
  const [xs, ys] = [steps(0), steps(1)];
  return Array.from({ length: HIGH * GRID + 1 }, (_, i) => long - i / GRID).some((up) => {
    // It comes from above.
    const outs = all.map((ps) => ps.map(([, , z]) => Math.min(at(z + up), at(z + up + OVER))));
    return xs.some((x) => ys.some((y) => all.every((ps, i) => ps.some((p, k) => Math.hypot(p[0] - x, p[1] - y) <= outs[i][k]))));
  });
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
