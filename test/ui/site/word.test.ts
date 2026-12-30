/** A word that is typed over: who hears of it, and when. */
import { expect, it, vi } from 'vitest';
import { wordBox } from '@/ui/site/word';
import { type Element, stubPage } from '../../support/page/elements';

stubPage();

type Input = Element & { value: string };

function box(now: string) {
  const take = vi.fn(), { el, show } = wordBox('Its name', take, 9), input = el as unknown as Input;
  show(now);
  const press = (key: string) => input.does('keydown', { key });
  return { take, input, show, press, type(text: string) { input.value = text; input.does('input'); } };
}

it.each([['Enter', ['Van']], ['Escape', []], ['a', []]])('is taken with Enter, and given up with Escape: %s', (key, heard) => {
  const { take, input, press, type } = box('Car');
  type(' Van ');
  press(key);
  expect([take.mock.calls.flat(), input.value]).toEqual([heard, key === 'a' ? ' Van ' : 'Car']);
});

it('is taken once by a click elsewhere, unless only another window came to the front', () => {
  const { take, input, type } = box('Car');
  type('Van');
  vi.stubGlobal('document', { ...document, hasFocus: () => false });
  input.blur();
  expect([take.mock.calls.length, input.value]).toEqual([0, 'Van']);
  vi.stubGlobal('document', { ...document, hasFocus: () => true });
  input.blur();
  input.blur();
  expect(take.mock.calls).toEqual([['Van']]);
});

it('tells nobody of the word that was there, and takes an empty one', () => {
  const { take, press, type } = box('Car');
  type('Car  ');
  press('Enter');
  expect(take).not.toHaveBeenCalled();
  type('');
  press('Enter');
  expect(take.mock.calls).toEqual([['']]);
});

it('shows what it is called now, but never over what somebody is typing', () => {
  const { input, show, press, type } = box('Car');
  show('Van');
  expect(input.value).toBe('Van');
  type('Su');
  show('Taxi');
  expect(input.value).toBe('Su');
  press('Escape');
  expect(input.value).toBe('Taxi');
});
