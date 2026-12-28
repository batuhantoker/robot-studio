import { afterEach, expect, it, vi } from 'vitest';
import { Watching } from '@/app/site/watching';

afterEach(() => void vi.unstubAllGlobals());

it('tells each panel as often as it asked for, and goes on when one fails, which isn’t kept quiet', () => {
  const watching = new Watching(), later: (() => void)[] = [], slow = vi.fn();
  vi.stubGlobal('queueMicrotask', (fn: () => void) => later.push(fn));
  watching.add(() => {
    throw new Error('No row for r2');
  }, 4);
  watching.add(slow, 1);
  for (let i = 0; i < 8; i++) watching.tell(0.25);
  expect(slow).toHaveBeenCalledTimes(2);
  expect(later.length).toBe(8);
  expect(later[0]).toThrow('No row for r2');
});
