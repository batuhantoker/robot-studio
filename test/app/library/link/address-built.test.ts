/** The address while a robot built from parts is on the stage. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Store } from '@/app/state/store';
import type { LibraryEntry, StudioState } from '@/app/state/types';

const catalog = { robots: [{ id: 'cart', title: 'Cart', license: {} }, { id: 'arm', title: 'Arm', license: {} }] };
vi.mock('@/app/library/catalog', () => ({ catalog: () => catalog }));

const built = (id: string, title: string) => ({ id, title, group: 'mine', build: { base: 'cart', arm: 'arm', tool: 'suction', at: { x: 0, y: 0, yaw: 0 }, load: 1 } }) as unknown as LibraryEntry;
const preset = { id: 'preset:x', title: 'X', group: 'preset' } as LibraryEntry;

describe('the address of a built robot', () => {
  let at: { pathname: string; search: string; hash: string }, store: Store<StudioState>;
  const wrote = vi.fn();

  beforeEach(async () => {
    vi.resetModules();
    wrote.mockClear();
    at = { pathname: '/', search: '?robot=preset:x&debug=1', hash: '' };
    vi.stubGlobal('location', at);
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
    vi.stubGlobal('history', { state: null, replaceState(state: unknown, _: string, url: string) {
      wrote();
      Object.assign(this, { state });
      at.search = url.slice(1);
    } });
    store = new Store({ library: [built('mine:1', 'Cart + Arm'), built('mine:2', 'Porter & co'), preset], activeId: 'preset:x', scene: [{}] } as unknown as StudioState);
    (await import('@/app/library/link/address')).bindAddress(store);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is its link, with a name only where it was given one', () => {
    store.set({ activeId: 'mine:1' });
    expect(at.search).toBe('?debug=1&build=cart.arm.suction');
    store.set({ activeId: 'mine:2' });
    expect(at.search).toBe('?debug=1&build=cart.arm.suction&name=Porter+%26+co');
    expect(history.state).toEqual({ entry: 'mine:2' });
  });

  it('goes when another robot comes, or stands beside it', () => {
    store.set({ activeId: 'mine:2' });
    store.set({ activeId: 'preset:x' });
    expect(at.search).toBe('?debug=1');
    store.set({ activeId: 'mine:1' });
    store.set({ scene: [{}, {}] as StudioState['scene'] });
    expect(at.search).toBe('?debug=1');
  });

  it('keeps a link that could not be opened when only the list of robots arrives, until another robot comes', () => {
    at.search = '?build=cart.arm&name=Porter';
    store.set({ library: [...store.state.library] });
    expect(at.search).toBe('?build=cart.arm&name=Porter');
    store.set({ activeId: 'mine:1' });
    store.set({ activeId: 'preset:x' });
    expect(at.search).toBe('');
  });

  it('is written once for each change, and a browser that refuses is left alone', () => {
    store.set({ activeId: 'mine:1' });
    store.set({ library: [...store.state.library] });
    expect(wrote).toHaveBeenCalledOnce();
    vi.stubGlobal('history', { state: null, replaceState: () => { throw new Error('SecurityError'); } });
    expect(() => store.set({ activeId: 'mine:2' })).not.toThrow();
  });
});
