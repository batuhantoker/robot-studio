/** Another tool for a catalog arm: kept for the next visit, written to the address, and compiled in. */
import type { EffectorKind } from '../../../core/robot/schema/types';
import { fittedTool, wear } from '../../robots/tools/fitted';
import type { Store } from '../../state/store';
import type { LibraryEntry, StudioState } from '../../state/types';
import { writeLink } from '../link/address';

/** After a load: the tool that really compiled, so a failed refit doesn't leave the choice pointing at a tool that isn't there. */
export function settleTool(store: Store<StudioState>, catalogId: string, kind: EffectorKind | null): void {
  if (fittedTool(catalogId) === kind) return;
  wear(catalogId, kind);
  store.set({ library: [...store.state.library] });
  writeLink(store.state);
}

/** A new entry object makes every placement of this robot reload with the tool compiled in. */
export function fitTool(store: Store<StudioState>, entry: LibraryEntry, kind: EffectorKind | null): void {
  if (!entry.catalogId) return;
  wear(entry.catalogId, kind);
  store.set({ library: store.state.library.map((e) => (e === entry ? { ...e } : e)) });
  writeLink(store.state);
}
