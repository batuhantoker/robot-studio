/** What a robot will go over parts with once it has come: its tool is known before that. */
import type { Covers } from '../../../core/site/surface/finishes';
import { coversBy } from '../../../core/site/surface/tools';
import type { Settings } from '../../../core/site/types';
import { toolAt } from '../../robots/tools/fitted';
import type { LibraryEntry } from '../../state/types';

/** `set` are the settings of its place. */
export function wearsBy(entry: LibraryEntry | undefined, set?: Settings): Covers | null {
  return entry ? coversBy(entry.build ? entry.build.tool : toolAt(entry, set)) : null;
}
