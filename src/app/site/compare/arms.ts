/** The arms that can be tried in the place of a robot, and what is the same for all of them: its tool and its job. */
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { readBuildQuery } from '../../../core/build/link';
import { armPart } from '../../../core/build/parts/table';
import type { Bought } from '../../../core/cost/robot';
import { DEFAULT_EFFECTOR, EFFECTOR_KINDS, isEffectorKind } from '../../../core/robot/effectors/kinds';
import { sizeOn } from '../../../core/robot/effectors/products';
import type { EffectorKind } from '../../../core/robot/schema/types';
import { isBuilt } from '../../../core/site/file/write';
import type { Layout } from '../../../core/site/layout';
import { nameOf } from '../../../core/site/people/jobs/words';
import { WEARS } from '../../../core/site/robots/fields';
import { DONE } from '../../../core/site/surface/finishes';
import { coversBy } from '../../../core/site/surface/tools';
import type { Settings } from '../../../core/site/types';
import type { Catalog } from '../../library/catalog';
import { cadTitle } from '../../library/entries';
import type { LibraryEntry } from '../../state/types';

export interface Arm {
  id: string;
  title: string;
  /** What it lifts (kg), where its maker says so. */
  payload: number | null;
  /** How far it reaches (m). */
  reach: number;
}

/** Those that take a tool. */
export function armsIn(catalog: Catalog): Arm[] {
  const all = catalog.robots.flatMap((r) => { const part = armFit(r.id) && armPart(r.id); return part ? [{ id: r.id, title: cadTitle(r), payload: part.rating?.payload ?? null, reach: part.foot.reach }] : []; });
  return all.sort((a, b) => a.title.localeCompare(b.title));
}

/** What a robot of a stage does its job with, or what it would need for that; the others get the same. */
export function toolOf(entry: string, { from, at, to, on }: Settings = {}, own: readonly LibraryEntry[] = []): EffectorKind {
  const its = own.find((e) => e.id === entry)?.build, tool = its ? its.tool : isBuilt(entry) ? readBuildQuery(new URLSearchParams(entry))?.build.tool : entry.split(WEARS)[1], isOver = !!on && !(from || at || to);
  if (isEffectorKind(tool) && ((on && coversBy(tool)) || (!isOver && EFFECTOR_KINDS[tool].grips))) return tool;
  return isOver ? 'sander' : DEFAULT_EFFECTOR;
}

/** That tool as it is bought for an arm. */
export const boughtFor = (arm: string, kind: EffectorKind): NonNullable<Bought['tool']> => ({ kind, label: EFFECTOR_KINDS[kind].label, size: sizeOn(kind, armFit(arm)!) });

/** "from Belt through CNC mill to Belt 5", "sanding the part on Part holder" */
export function doesOf(layout: Layout, { from, at, to, on }: Settings = {}, tool: EffectorKind = DEFAULT_EFFECTOR): string {
  const name = (id: Settings[string]) => nameOf(layout, String(id)), covers = coversBy(tool);
  if (covers) return `${DONE[covers.does][0].toLowerCase()} the part on ${name(on)}`;
  return [from && `from ${name(from)}`, at && `through ${name(at)}`, to && `to ${name(to)}`].filter(Boolean).join(' ');
}
