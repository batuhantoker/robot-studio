/** Another tool for the arm in control: kept for the next visit, written to the address, and compiled in. */
import type { EffectorKind } from '../../../core/robot/schema/types';
import { placed } from '../../../core/site/edit/change';
import { hasJob } from '../../../core/site/robots/fields';
import { fittedTool, wear } from '../../robots/tools/fitted';
import { setTool } from '../../stage/scene';
import type { Store } from '../../state/store';
import type { SceneRobot, StudioState } from '../../state/types';
import { writeLink } from '../link/address';

const placeOf = ({ scene, activeKey }: StudioState): SceneRobot | undefined => scene.find((r) => r.key === activeKey);

/** After a load: the tool that really compiled, so a failed refit doesn't leave the choice pointing at a tool that isn't there. */
export function settleTool(store: Store<StudioState>, catalogId: string, kind: EffectorKind | null): void {
  const { set } = placeOf(store.state) ?? {};
  if (fittedTool(catalogId, set) === kind) return;
  if (set?.tool) setTool(store, store.state.activeKey, kind);
  else {
    wear(catalogId, kind);
    store.set({ library: [...store.state.library] });
  }
  writeLink(store.state);
}

/** Beside others, or with a job, the tool belongs to its place on the stage; else to every arm like it, from now on. */
export function fitTool(store: Store<StudioState>, kind: EffectorKind | null): void {
  const { library, activeId, scene, activeKey } = store.state, entry = library.find((e) => e.id === activeId), set = placeOf(store.state)?.set;
  if (!entry?.catalogId) return;
  if (scene.length > 1 || hasJob(set)) setTool(store, activeKey, kind);
  else {
    wear(entry.catalogId, kind);
    // As a new object it is loaded again, with the tool compiled in.
    store.set({ library: library.map((e) => (e === entry ? { ...e } : e)), ...(set?.tool && { scene: scene.map((r) => placed(r, { ...r.set, tool: '' })) }) });
  }
  writeLink(store.state);
}
