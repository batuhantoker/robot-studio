import { afterEach, expect, it, vi } from 'vitest';
import { PilotInput } from '@/app/modes/pilot/input';

afterEach(() => vi.unstubAllGlobals());

it('leaves its keys to a field that is typed in, and the arrows to a slider', () => {
  const on: Record<string, (e: unknown) => void> = {};
  vi.stubGlobal('addEventListener', (type: string, f: (e: unknown) => void) => (on[type] ??= f));
  const input = new PilotInput({ addEventListener: () => undefined } as unknown as HTMLCanvasElement, () => true, () => undefined, () => false);
  const drives = (code: string, type?: string) => {
    on.keydown({ code, target: { closest: () => (type ? { type } : null) }, preventDefault: () => undefined });
    const way = input.axis(code, 'KeyS');
    on.keyup({ code });
    return way;
  };
  expect([drives('KeyW'), drives('KeyW', 'range'), drives('KeyW', 'text')]).toEqual([1, 1, 0]);
  expect([drives('ArrowUp'), drives('ArrowUp', 'range')]).toEqual([1, 0]);
});

it('wakes the robot with a key that drives or grips, before it asks whether it steers, and with no other', () => {
  const on: Record<string, (e: unknown) => void> = {}, pressed: string[] = [];
  vi.stubGlobal('addEventListener', (type: string, f: (e: unknown) => void) => (on[type] ??= f));
  let steers = false;
  const input = new PilotInput({ addEventListener: () => undefined } as unknown as HTMLCanvasElement, () => steers, () => undefined, () => false, undefined, (code) => pressed.push(code), () => (steers = true));
  const press = (code: string) => on.keydown({ code, target: { closest: () => null }, preventDefault: () => undefined });
  press('KeyC');
  press('Digit1');
  expect(steers).toBe(false);
  press('KeyW');
  expect([steers, input.axis('KeyW', 'KeyS')]).toEqual([true, 1]);
  steers = false;
  press('Space');
  expect([steers, pressed]).toEqual([true, ['Space']]);
});
