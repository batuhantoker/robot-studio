/** What a robot will go over parts with once it has come: its tool is known before that. */
import type { Covers } from '../../../core/site/surface/finishes';
import { coversBy } from '../../../core/site/surface/tools';
import type { Settings } from '../../../core/site/types';
import { fittedTool } from '../../robots/tools/fitted';
import type { LibraryEntry } from '../../state/types';

/** `set` are the settings of its place. */
export function wearsBy(entry: LibraryEntry | undefined, set?: Settings): Covers | null {
  if (!entry) return null;
  const { build, catalogId, spec } = entry;
  return coversBy(build ? build.tool : catalogId ? fittedTool(catalogId, set) : spec?.effector);
}
