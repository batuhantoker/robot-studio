/** What can be tried out for the robot that is picked: other places, and other arms where that is known to work. */
import { describe, expect, it, vi } from 'vitest';
import type { Came, Looking } from '@/app/site/compare/places';
import { BEST, BETTER, triesRow } from '@/ui/site/compare/tries';
import type { Desk } from '@/ui/site/desk';
import { type Element, stubPage } from '../../../support/page/elements';

stubPage();

/** `on` is the place of a line where the robot works, if it does. */
function row(on: string | null, can = true) {
  const places = { looking: null as Looking | null, can: () => can, lineOf: () => on, isFor: (key: string) => !!places.looking?.at.includes(on ?? key), place: vi.fn(async (_: string): Promise<Came> => ({ says: 'Done.', moved: ['station-1'] })) };
  const desk = { trials: { places, can: () => can && !on, compare: vi.fn() }, note: vi.fn(), see: vi.fn(), site: { undo: vi.fn() } }, part = triesRow(desk as unknown as Desk), el = part.el as unknown as Element, [place, compare] = el.children as (Element & { disabled: boolean; title: string })[];
  const update = (key: string | null = 'main') => part.update({ robot: key && { key } } as never);
  update();
  return { desk, places, el, place, compare, update, says: () => place.children.at(-1)!.textContent };
}

describe('the buttons of a robot with a job', () => {
  it('put it at its best place, or compare arms for it', async () => {
    const { desk, el, place, compare, says } = row(null);
    expect([el.hidden, says(), place.title, compare.hidden]).toEqual([false, 'Best place', BEST, false]);
    place.click();
    await Promise.resolve().then(() => undefined);
    expect([desk.note.mock.lastCall![0], desk.see.mock.calls]).toEqual(['Done.', [['station-1']]]);
    desk.note.mock.lastCall![1].run();
    expect(desk.site.undo).toHaveBeenCalledOnce();
  });

  it('say how far it is', () => {
    const { places, says, update } = row(null);
    for (const [share, text] of [[undefined, 'Looking…'], [0, 'Looking… 0%'], [0.119, 'Looking… 11%']] as const) {
      places.looking = { at: ['main'], through: 0, share };
      update();
      expect(says()).toBe(text);
    }
  });

  it('are about all who work at the same place of a line, where arms can’t be compared yet', () => {
    const { places, place, compare, says, update } = row('station-1');
    expect([says(), place.title, compare.hidden]).toEqual(['Best places', BETTER, true]);
    places.looking = { at: ['station-1'], through: 0 };
    update();
    expect([says(), place.disabled]).toEqual(['Looking…', true]);
    places.looking = { at: ['station-2'], through: 0 };
    update();
    expect([says(), place.disabled]).toEqual(['Best places', true]);
  });

  it('aren’t there without a robot, or for one that has nothing to do', () => {
    const { el, update } = row(null);
    update(null);
    expect([el.hidden, row(null, false).el.hidden]).toEqual([true, true]);
  });
});
