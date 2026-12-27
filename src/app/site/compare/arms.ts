/** The arms that can be tried in the place of a robot, and what is the same for all of them: its tool and its job. */
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { readBuildQuery } from '../../../core/build/link';
import { armPart } from '../../../core/build/parts/table';
import { DEFAULT_EFFECTOR, EFFECTOR_KINDS, isEffectorKind } from '../../../core/robot/effectors/kinds';
import type { EffectorKind } from '../../../core/robot/schema/types';
import { isBuilt } from '../../../core/site/file/write';
import type { Layout } from '../../../core/site/layout';
import { nameOf } from '../../../core/site/people/jobs/words';
import { WEARS } from '../../../core/site/robots/fields';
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

/** What a robot of a stage holds things with; the others get the same. */
export function toolOf(entry: string, own: readonly LibraryEntry[] = []): EffectorKind {
  const its = own.find((e) => e.id === entry)?.build, tool = its ? its.tool : isBuilt(entry) ? readBuildQuery(new URLSearchParams(entry))?.build.tool : entry.split(WEARS)[1];
  return isEffectorKind(tool) && EFFECTOR_KINDS[tool].grips ? tool : DEFAULT_EFFECTOR;
}

/** "from Belt through CNC mill to Belt 5" */
export function doesOf(layout: Layout, { from, at, to }: Settings = {}): string {
  const name = (id: Settings[string]) => nameOf(layout, String(id));
  return [from && `from ${name(from)}`, at && `through ${name(at)}`, to && `to ${name(to)}`].filter(Boolean).join(' ');
}
