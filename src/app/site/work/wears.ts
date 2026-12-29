/** What a robot will do to parts that stand still once it has come: its tool is known before that. */
import { type Wears, wearsOf } from '../../../core/site/surface/tools';
import type { Settings } from '../../../core/site/types';
import { toolAt } from '../../robots/tools/fitted';
import type { LibraryEntry } from '../../state/types';

/** `set` are the settings of its place. */
export function wearsBy(entry: LibraryEntry | undefined, set?: Settings): Wears | null {
  return entry ? wearsOf(entry.build ? entry.build.tool : toolAt(entry, set)) : null;
}
