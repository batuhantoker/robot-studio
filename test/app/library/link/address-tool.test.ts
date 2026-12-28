/** The tool of an arm outlives the page: for every arm like it, or for its place on the stage, and in the address of a lone one. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import type { Store } from '@/app/state/store';
import type { LibraryEntry, SceneRobot, StudioState } from '@/app/state/types';
import type { Settings } from '@/core/site/types';

const ARM = 'armor-ur5e', TOOLS = 'robot-studio.tools.v1', ORIGIN = { x: 0, y: 0, yaw: 0 };
const entry = { id: `cad:${ARM}`, catalogId: ARM } as LibraryEntry;

function browser(search: string, saved: Record<string, string> = {}) {
  const items = new Map(Object.entries(saved));
  const at = { pathname: '/', search, hash: '' };
  vi.stubGlobal('location', at);
  vi.stubGlobal('history', { replaceState: (_: unknown, __: string, url: string) => (at.search = url.slice(1)) });
  vi.stubGlobal('localStorage', { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => items.set(k, v), removeItem: (k: string) => items.delete(k) });
  return { at, items, tools: () => JSON.parse(items.get(TOOLS) ?? '{}') };
}

/** With the arm in control as `main`, at a place with these settings, and so many others beside it. */
function store(set?: Settings, others = 0) {
  const scene = Array.from({ length: 1 + others }, (_, i): SceneRobot => ({ key: i ? `r${i + 1}` : 'main', entryId: entry.id, base: ORIGIN, parked: null, ...(!i && set && { set }) }));
  const state = { library: [entry], activeId: entry.id, activeKey: 'main', scene } as unknown as StudioState;
  return { state, set: (p: Partial<StudioState>) => Object.assign(state, p), on: () => {} } as unknown as Store<StudioState>;
}
const tools = async () => ({ ...(await import('@/app/library/edit/tools')), ...(await import('@/app/robots/tools/fitted')) });
const setOf = (s: Store<StudioState>) => s.state.scene[0].set;

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

describe('a tool for a lone arm', () => {
  it('writes its address, is kept for all like it, and swaps the entry so that it loads again', async () => {
    const { at, tools: kept } = browser(''), { fitTool, fittedTool } = await tools(), s = store();
    fitTool(s, 'parallel');
    expect([fittedTool(ARM), at.search, kept()]).toEqual(['parallel', `?robot=cad:${ARM}&tool=parallel`, { [ARM]: 'parallel' }]);
    expect([s.state.library[0] === entry, setOf(s)]).toEqual([false, undefined]);
  });

  it('is the one of all like it again where its place had one of its own without a job', async () => {
    const { at, tools: kept } = browser(''), { fitTool } = await tools(), s = store({ tool: 'sander', stand: 0.4 });
    fitTool(s, 'parallel');
    expect([setOf(s), at.search, kept()]).toEqual([{ stand: 0.4 }, `?robot=cad:${ARM}&tool=parallel`, { [ARM]: 'parallel' }]);
  });

  it('falls back to what really compiled when a refit fails', async () => {
    const { at, tools: kept } = browser(''), { fitTool, settleTool, fittedTool } = await tools(), s = store();
    fitTool(s, 'suction');
    settleTool(s, ARM, null);
    expect([fittedTool(ARM), at.search, kept()]).toEqual([null, '', {}]);
  });
});

describe('a tool for an arm on a stage', () => {
  it('is that of its place where it has a job or stands beside others, and nobody else’s', async () => {
    for (const [set, others, address] of [[{ on: 'holder-1' }, 0, `?robot=cad:${ARM}&tool=sander`], [undefined, 1, '']] as const) {
      vi.resetModules();
      const { at, tools: kept } = browser('', { [TOOLS]: JSON.stringify({ [ARM]: 'suction' }) }), { fitTool, settleTool, fittedTool, equipped } = await tools(), s = store(set, others);
      fitTool(s, 'sander');
      expect([setOf(s), at.search, kept(), fittedTool(ARM), s.state.library[0] === entry]).toEqual([{ ...set, tool: 'sander' }, address, { [ARM]: 'suction' }, 'suction', true]);
      expect([equipped(entry, setOf(s)).wears, equipped(entry, setOf(s)) === equipped(entry, { tool: 'sander' }), equipped(entry, { tool: 'suction' }) === entry]).toEqual(['sander', true, true]);
      // It couldn't be built, so the arm has what it had.
      settleTool(s, ARM, null);
      expect([setOf(s), kept()]).toEqual([{ ...set, tool: 'none' }, { [ARM]: 'suction' }]);
    }
  });

  it('is none on an arm that carries its own', async () => {
    browser('');
    const { fittedTool, equipped } = await tools(), panda = { id: 'cad:franka_panda', catalogId: 'franka_panda' } as LibraryEntry;
    expect([fittedTool('franka_panda', { tool: 'parallel' }), equipped(panda, { tool: 'parallel' }) === panda]).toEqual([null, true]);
  });
});

describe('the page comes back', () => {
  /** What its place says then, what the arm wears, and what all like it do; `saved` is what its place on the user's stage says. */
  async function comes(search: string, kept: object, saved?: Settings) {
    const { tools: now } = browser(search, { [TOOLS]: JSON.stringify(kept), 'robot-studio:surroundings': JSON.stringify({ environment: 'built' }) });
    const { saveSite } = await import('@/app/site/storage'), { initialState } = await import('@/app/bootstrap/initial-state'), { fittedTool } = await tools();
    if (saved) saveSite({ id: 'mine', name: 'Mine', items: [{ id: 'holder-1', kind: 'holder', at: ORIGIN, set: {} }], robots: [{ key: 'main', entry: entry.id, at: ORIGIN, set: saved }] });
    const { activeId, scene: [{ set }] } = initialState({ robots: [{ id: ARM, title: 'UR5e', maker: 'x', tags: [], files: [], license: { spdx: 'MIT' } }] } as unknown as Catalog);
    expect(activeId).toBe(entry.id);
    return [set, fittedTool(ARM, set), now()];
  }
  const link = (tool: string) => `?robot=cad:${ARM}&tool=${tool}`;

  it('with the tool that all like it wear, without a word at its place', async () => {
    expect(await comes(`?robot=cad:${ARM}`, { [ARM]: 'suction', junk: 'laser' })).toEqual([undefined, 'suction', { [ARM]: 'suction', junk: 'laser' }]);
    expect(await comes(link('suction'), { [ARM]: 'suction' })).toEqual([undefined, 'suction', { [ARM]: 'suction' }]);
  });

  it('with the one that a link names, and all like it stay as they are', async () => {
    expect(await comes(link('parallel'), { [ARM]: 'suction' })).toEqual([{ tool: 'parallel' }, 'parallel', { [ARM]: 'suction' }]);
    expect(await comes(link('none'), { [ARM]: 'suction' })).toEqual([{ tool: 'none' }, null, { [ARM]: 'suction' }]);
    expect(await comes(link('laser'), { [ARM]: 'suction' })).toEqual([undefined, 'suction', { [ARM]: 'suction' }]);
  });

  it('with the one of its place on the user’s stage, unless a link names another', async () => {
    const job = { tool: 'sander', on: 'holder-1' };
    expect(await comes('', { [ARM]: 'suction' }, job)).toEqual([job, 'sander', { [ARM]: 'suction' }]);
    expect(await comes(link('sander'), {}, job)).toEqual([job, 'sander', {}]);
    expect(await comes(link('scanner'), {}, job)).toEqual([{ ...job, tool: 'scanner' }, 'scanner', {}]);
  });
});
