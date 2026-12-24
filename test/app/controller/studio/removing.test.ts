/** Deleting a robot: what stands on the stage afterwards, and bringing it back. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { removeRobot } from '@/app/controller/studio/library-actions';
import { addToScene, bindScene } from '@/app/controller/stage/scene';
import { Store } from '@/app/state/store';
import type { LibraryEntry, SceneRobot, StudioState } from '@/app/state/types';

const saved = vi.fn();
const mine = (id: string, base = 'husky') => ({ id, title: id.toUpperCase(), group: 'mine', build: { base, arm: 'ur5e' } }) as LibraryEntry;
const preset = { id: 'x', title: 'X', group: 'preset' } as LibraryEntry, husky = { id: 'cad:husky', catalogId: 'husky', title: 'Husky', group: 'cad' } as LibraryEntry;

function studio(library: LibraryEntry[], activeId: string, ...beside: string[]): Store<StudioState> {
  const at = (key: string, entryId: string): SceneRobot => ({ key, entryId, base: { x: 0, y: 0, yaw: 0 }, parked: null });
  const store = new Store({ library, activeId, activeKey: 'main', scene: [at('main', activeId), ...beside.map((id, i) => at(`r${i + 2}`, id))], q: [], waypoints: [], motion: {} } as unknown as StudioState);
  bindScene(store);
  return store;
}

describe('deleting a robot', () => {
  beforeEach(() => {
    saved.mockClear();
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: (key: string, v: string) => key.includes('mine') && saved(JSON.parse(v).map((r: { id: string }) => r.id)) });
  });
  const add = () => expect.unreachable();

  it('goes on to the user’s next robot, or the one before the last', () => {
    const store = studio([mine('a'), mine('b'), mine('c'), preset], 'b');
    removeRobot(store, add);
    expect(store.state.activeId).toBe('c');
    removeRobot(store, add);
    expect(store.state.activeId).toBe('a');
    expect(saved.mock.calls).toEqual([[['a', 'c']], [['a']]]);
  });

  it('goes back to the base it stood on when it was the user’s last', () => {
    const store = studio([mine('a'), preset, husky], 'a');
    removeRobot(store, add);
    expect(store.state.activeId).toBe('cad:husky');
    const other = studio([mine('a', 'gone'), preset, husky], 'a');
    removeRobot(other, add);
    expect(other.state.activeId).toBe('x');
  });

  it('brings it back where it was in the list, and shows it', () => {
    const library = [mine('a'), mine('b'), preset], store = studio(library, 'b');
    const { title, undo } = removeRobot(store, add);
    expect(title).toBe('B');
    undo();
    expect(store.state.library).toEqual(library);
    expect(store.state.activeId).toBe('b');
    expect(saved).toHaveBeenLastCalledWith(['a', 'b']);
  });

  it('leaves the stage to a robot that stands beside it, and comes back beside it', () => {
    const store = studio([mine('a'), mine('b'), preset], 'a', 'x', 'a');
    const { undo } = removeRobot(store, (id) => addToScene(store, id));
    expect(store.state.activeId).toBe('x');
    expect(store.state.scene.map((r) => r.entryId)).toEqual(['x']);
    undo();
    expect(store.state.activeId).toBe('a');
    expect(store.state.scene.map((r) => r.entryId)).toEqual(['x', 'a']);
  });
});
