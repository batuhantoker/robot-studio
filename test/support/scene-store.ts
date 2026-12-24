/** A store with one robot on the stage and what it saves kept in memory; nothing is ever loaded. */
import { vi } from 'vitest';
import { bindScene } from '@/app/controller/stage/scene';
import { ORIGIN } from '@/app/scene/frame';
import { freshRobot } from '@/app/scene/parked';
import { Store } from '@/app/state/store';
import type { LibraryEntry, StudioState } from '@/app/state/types';

export const memory = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
});

const entry = (id: string): LibraryEntry => ({ id, title: id, group: 'cad', subtitle: '', dof: 6, chainDof: 6, category: 'arm', maker: '', tags: [], localOnly: false });
export const library = ['cad:ur5e', 'cad:panda', 'cad:go2'].map(entry);

export function studio(): Store<StudioState> {
  const store = new Store({
    library, activeId: 'cad:ur5e', fieldsOf: 'cad:ur5e', ...freshRobot(), scene: [{ key: 'main', entryId: 'cad:ur5e', base: { ...ORIGIN }, parked: null }], activeKey: 'main',
  } as StudioState);
  bindScene(store);
  return store;
}

/** The robot picked or taken has loaded, and does this. */
export const loaded = (store: Store<StudioState>, own: Partial<StudioState>) => store.set({ fieldsOf: store.state.activeId, ...own });
