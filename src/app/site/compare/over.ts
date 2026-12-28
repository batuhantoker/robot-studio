/** The job of a robot that goes all over a part: which part that is, why an arm can't do it as far as its figures tell, and what came of it. */
import { armPart } from '../../../core/build/parts/table';
import type { ArmPart } from '../../../core/build/parts/types';
import { type Vec3, add, scale } from '../../../core/math/linear/vec';
import { PURPOSES } from '../../../core/purpose/table';
import type { EffectorKind } from '../../../core/robot/schema/types';
import { HIGH } from '../../../core/site/robots/spot/look';
import { ENOUGH, timeFor } from '../../../core/site/run/counts/covered';
import { DONE, type Does, OFF } from '../../../core/site/surface/finishes';
import { type HeldPart, partOn } from '../../../core/site/surface/held';
import { coversBy } from '../../../core/site/surface/tools';
import { layout } from '../../../core/site/layout';
import type { Site } from '../../../core/site/types';
import { toolWeight } from '../../library/builder/tool-weight';
import type { Result } from '../trial/run';

/** What it does with that tool to which part; null for one that has another job. */
export interface OverJob extends HeldPart {
  does: Does;
}

export function overOf(site: Site, key: string, tool: EffectorKind): OverJob | null {
  const covers = coversBy(tool), held = covers && partOn(layout(site), site.robots!.find((r) => r.key === key)!.set?.on);
  return held && { ...held, does: covers.does };
}

/** What it has to manage beside its tool (kg): the least push that a sander does anything with, or hoses. */
const LEAST: Readonly<Record<Does, number>> = { sand: PURPOSES.sand.load.is![0]!, paint: PURPOSES.paint.load.is![1]!, scan: PURPOSES.check.load.is![1]! };
const WEAK: Readonly<Record<Does, string>> = { sand: 'Too weak to press a sander onto the part', paint: 'Too weak for a spray gun and its hoses', scan: 'Too weak for a scanner' };
/** So many places along a part and across it stand for all of it. The shoulder is put to places so far apart (m), none of them further than that from any other. */
const PLACES = 12, STEP = 0.1, OFF_BY = 0.09;

/** The share of the part that is no further from its shoulder than it is long, from the best place there is; 1 as soon as that is enough. */
function mostOf({ foot: { reach, shoulder } }: ArmPart, length: number, { patch, does }: OverJob): number {
  const far = reach + OFF_BY, mid = (i: number) => (i + 0.5) / PLACES;
  // Where its flange has to be, in the frame of what holds the part.
  const all = Array.from({ length: PLACES ** 2 }, (_, i): Vec3 => { const { p, n } = patch.at(mid(i % PLACES), mid(Math.floor(i / PLACES))); return add(p, scale(n, OFF[does] + length)); });
  const steps = (k: 0 | 1) => { const vs = all.map((p) => p[k]), from = Math.min(...vs) - far; return Array.from({ length: Math.ceil((Math.max(...vs) + far - from) / STEP) + 1 }, (_, i) => from + i * STEP); };
  let most = 0;
  for (let z = shoulder; z <= shoulder + HIGH; z += STEP) for (const x of steps(0)) for (const y of steps(1)) {
    let n = 0;
    for (const p of all) n += Number((p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2 <= far * far);
    if (n >= ENOUGH * all.length) return 1;
    most = Math.max(most, n);
  }
  return most / all.length;
}

/** '' where it may be able to. */
export function ruledOver(arm: string, tool: EffectorKind, its: OverJob): string {
  const part = armPart(arm), payload = part?.rating?.payload ?? null, { kg, length } = toolWeight(arm, tool);
  if (payload && payload < kg + LEAST[its.does]) return WEAK[its.does];
  const most = part ? mostOf(part, length, its) : 1;
  return most < ENOUGH ? `Gets to no more than ${5 * Math.ceil(20 * most)}% of the part` : '';
}

/** Parts an hour, the share of one that gets done, and where the time goes, whatever is slower elsewhere; a text where too little gets done. */
export function doneOver({ things }: Pick<Result, 'things'>, { id, does }: Pick<OverJob, 'id' | 'does'>): { rate: number; gets: number; verdict: string } | string {
  const { name, last } = things.find((t) => t.id === id) ?? {};
  if (!last) return 'Isn’t through with a part within an hour';
  const gets = last.past.find((d) => d.does === does)?.share ?? 0;
  return gets < ENOUGH ? `Gets ${gets ? `only ${Math.floor(100 * gets)}%` : 'nothing'} of the part ${DONE[does][1]}` : { rate: 3600 / last.took, gets, verdict: `${name} takes ${timeFor(last)}` };
}
