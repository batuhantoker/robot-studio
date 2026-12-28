/** What a robot will go over parts with once it has come: its tool is known before that. */
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import type { EffectorKind } from '../../../core/robot/schema/types';
import type { Covers } from '../../../core/site/surface/finishes';
import { coversBy } from '../../../core/site/surface/tools';
import type { LibraryEntry } from '../../state/types';

/** `fitted` says which tool an arm of the library wears. */
export function wearsBy(entry: LibraryEntry | undefined, fitted: (catalogId: string) => EffectorKind | null | undefined): Covers | null {
  if (!entry) return null;
  const { build, catalogId, spec } = entry, arm = build?.arm ?? catalogId;
  return coversBy(build ? build.tool : catalogId ? fitted(catalogId) : spec?.effector, (arm && armFit(arm)?.size) || undefined);
}
