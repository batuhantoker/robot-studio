/** The user's robots in the browser's storage, also when there is no room left in it. */
import { expect, it, vi } from 'vitest';
import type { SavedRobot } from '@/app/library/storage';

it('goes on without room to save, and says so until there is', async () => {
  const kept = new Map<string, string>();
  let full = false;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new DOMException('full', 'QuotaExceededError');
      kept.set(k, v);
    },
  });
  const { loadMine, mineSaved, saveMine } = await import('@/app/library/storage');
  const robot = (id: string): SavedRobot => ({ id, title: id, build: { base: 'a', arm: 'b', tool: null, at: { x: 0, y: 0, yaw: 0 }, load: 1 } });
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
