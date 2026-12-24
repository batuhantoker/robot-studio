/** The user's robots in the browser's storage, also when there is no room left in it, when it is broken, and with the studio open in two tabs. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SavedRobot } from '@/app/library/storage';

const KEY = 'robot-studio.mine.v1';
const kept = new Map<string, string>();
let full = false;
const robot = (id: string, title = id): SavedRobot => ({ id, title, build: { base: 'a', arm: 'b', tool: null, at: { x: 0, y: 0, yaw: 0 }, load: 1 } });
const names = () => (JSON.parse(kept.get(KEY)!) as { title: string }[]).map((r) => r.title);

/** A tab has modules of its own, and shares the storage. */
async function openTab() {
  vi.resetModules();
  return import('@/app/library/storage');
}

beforeEach(() => {
  kept.clear();
  full = false;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new DOMException('full', 'QuotaExceededError');
      kept.set(k, v);
    },
  });
});

it('goes on without room to save, and says so until there is', async () => {
  const { loadMine, mineSaved, saveMine } = await openTab();
  saveMine([robot('one')]);
  expect(mineSaved()).toBe(true);
  full = true;
  saveMine([robot('two'), robot('one')]);
  expect(mineSaved()).toBe(false);
  expect(loadMine().map((r) => r.id)).toEqual(['one']);
  full = false;
  saveMine([robot('two'), robot('one')]);
  expect(mineSaved()).toBe(true);
  expect(loadMine().map((r) => r.id)).toEqual(['two', 'one']);
});

describe('broken storage', () => {
  it('gives the robots in it that can be read', async () => {
    kept.set(KEY, JSON.stringify([null, 7, { title: 'no id', build: robot('x') }, { ...robot('x'), id: 5 }, robot('one')]));
    expect((await openTab()).loadMine().map((r) => r.id)).toEqual(['one']);
  });

  it.each(['garbage', '{}', 'null'])('can be saved over: %s', async (text) => {
    kept.set(KEY, text);
    const { loadMine, mineSaved, saveMine } = await openTab();
    expect(loadMine()).toEqual([]);
    saveMine([robot('one')]);
    expect(mineSaved()).toBe(true);
    expect(names()).toEqual(['one']);
  });

  it('keeps one that can’t be read here, as another version may', async () => {
    kept.set(KEY, JSON.stringify([{ id: 'odd', title: 'odd', later: true }, robot('one')]));
    const { loadMine, saveMine } = await openTab();
    expect(loadMine()).toHaveLength(1);
    saveMine([robot('one', 'Porter')]);
    expect(names()).toEqual(['Porter', 'odd']);
  });
});

describe('two tabs', () => {
  it('keep each other’s new robots and changes', async () => {
    kept.set(KEY, JSON.stringify([robot('one'), robot('two')]));
    const here = await openTab(), mine = here.loadMine(), there = await openTab();
    there.loadMine();
    there.saveMine([robot('new'), robot('one', 'Porter'), robot('two')]);
    here.saveMine([mine[0], robot('two', 'Lifter')]);
    expect(names()).toEqual(['Porter', 'Lifter', 'new']);
  });

  it('delete a robot, and bring it back', async () => {
    kept.set(KEY, JSON.stringify([robot('one'), robot('two')]));
    const here = await openTab(), mine = here.loadMine(), there = await openTab();
    there.saveMine([robot('new'), ...there.loadMine()]);
    here.saveMine([mine[1]]);
    expect(names()).toEqual(['two', 'new']);
    here.saveMine(mine);
    expect(names()).toEqual(['one', 'two', 'new']);
  });
});
