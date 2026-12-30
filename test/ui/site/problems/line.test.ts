/** The line that says what is wrong on the stage, and what its button does. */
import { describe, expect, it, vi } from 'vitest';
import type { Came, Looking } from '@/app/site/compare/places';
import type { Wrong } from '@/app/site/problems/wrong';
import type { Problem } from '@/core/site/check/problem';
import type { Desk } from '@/ui/site/desk';
import { mountProblems } from '@/ui/site/problems/line';
import { type Element, stubPage } from '../../../support/page/elements';
import { deskOf } from '../../../support/site/desk';
import { item } from '../../../support/site/made';

stubPage();

const FAR: Problem = { id: 'stuck:main', level: 'care', words: [{ id: 'main' }, ' can’t reach Belt.'], label: 'Show it', shows: ['main', 'belt-1'], seeks: 'main' };

/** The line over a stage where this is wrong, which can be changed. */
function line(...wrong: Problem[]) {
  const { store, site, robots } = deskOf([item('belt-1', 3), item('station-1', 0, 9), item('station-2', 9, 9)]), host = document.createElement('div') as unknown as Element, answers: ((a: Came) => void)[] = [];
  const looks = (at: readonly string[]) => { places.looking = { at, through: 0 }; return new Promise<Came>((done) => void answers.push((a) => { places.looking = null; done(a); })); };
  const places = { looking: null as Looking | null, worth: ['station-1', 'station-2'], can: vi.fn(() => true), isFor: (key: string) => !!places.looking?.at.includes(key), place: vi.fn((key: string) => looks([key])), ease: vi.fn((...ons: string[]) => looks(ons)), free: vi.fn((...keys: string[]) => looks(keys)), alongWith: vi.fn((key: string, all: readonly string[]) => (key.startsWith('at-line') ? [] : all.filter((k) => !k.startsWith('at-line')))) }, trials = { places };
  const desk = { store, site, robots, trials, blame: vi.fn(), show: vi.fn(), see: vi.fn(), note: vi.fn(), point: vi.fn() }, mend = vi.fn(() => ({ ...store.state.site, name: 'Better' }));
  let look = () => {};
  vi.spyOn(site, 'watch').mockImplementation((fn) => void (look = fn));
  mountProblems(host as unknown as HTMLElement, desk as unknown as Desk, { look: () => wrong, mend } as unknown as Wrong);
  look();
  const button = () => host.all('tb')[0] as Element & { disabled: boolean }, says = () => host.all('site-problem').map((e) => e.children[1].children[0].textContent);
  const answer = async (says: string, ...moved: string[]) => {
    answers.shift()!({ says, moved });
    await new Promise((r) => setTimeout(r));
    look();
  };
  return { desk, places, mend, wrong, look: () => look(), says, button, answer };
}

describe('the line for what is wrong', () => {
  it('shows the worst, and nothing once it is put right', () => {
    const its = line({ ...FAR, seeks: undefined });
    expect([its.says(), its.button().textContent]).toEqual([['Robot main can’t reach Belt.'], 'Show it']);
    its.button().click();
    expect([its.desk.show.mock.calls, its.places.place.mock.calls]).toEqual([[['main', 'belt-1']], []]);
    its.wrong.pop();
    its.look();
    expect(its.says()).toEqual([]);
  });

  it('changes the stage where that helps, and has no button where nothing does', () => {
    const its = line({ id: 'a', level: 'wrong', words: [{ id: 'belt-1' }, ' is outside.'], label: 'Bring it in', tries: [] }), { site } = its.desk;
    expect(its.button().textContent).toBe('Bring it in');
    its.button().click();
    expect([site.plant.layout.site.name, its.desk.see.mock.calls]).toEqual(['Better', []]);
    its.mend.mockReturnValue(null as never);
    its.wrong.splice(0, 1, { ...its.wrong[0], id: 'b' });
    its.look();
    expect(its.button()).toBeUndefined();
  });
});

it('shows what its button has put on the stage', () => {
  const its = line({ id: 'a', level: 'care', words: [{ id: 'belt-1' }, ' lacks something.'], label: 'Add it', tries: [] }), { site, see } = its.desk, was = site.plant.layout.site;
  its.mend.mockReturnValue({ ...was, name: 'More', items: [...was.items, item('bench-1', 9, 9), item('dock-1', 20, 9)] });
  its.button().click();
  expect(see.mock.calls).toEqual([['bench-1', 'dock-1']]);
});

describe('a robot that can’t do its job from where it stands', () => {
  it('is put where it can, which can be undone', async () => {
    const its = line(FAR), { note, see, site } = its.desk, undo = vi.spyOn(site, 'undo');
    expect(its.button().textContent).toBe('Find a place');
    its.button().click();
    its.look();
    expect([its.places.free.mock.calls, its.button().textContent, its.button().disabled]).toEqual([[['main']], 'Looking…', true]);
    its.places.looking = { at: ['main'], through: 0, share: 0.379 };
    its.look();
    expect(its.button().textContent).toBe('Looking… 37%');
    await its.answer('It gets to everything from its new place.', 'main');
    expect([note.mock.lastCall![0], see.mock.calls, its.button().disabled]).toEqual(['It gets to everything from its new place.', [['main']], false]);
    note.mock.lastCall![1].run();
    expect(undo).toHaveBeenCalledOnce();
  });

  it('gets one together with all the others that bring things, whichever is shown', async () => {
    const more = ['r2', 'at-line-1'].map((key): Problem => ({ ...FAR, id: `stuck:${key}`, words: [{ id: key }, ' can’t reach Belt.'], seeks: key })), its = line(FAR, { ...FAR, id: 'other', seeks: undefined }, ...more), { places } = its;
    expect(its.button().textContent).toBe('Find places');
    its.button().click();
    expect([places.free.mock.calls, places.place.mock.calls]).toEqual([[['main', 'r2']], []]);
    await its.answer('2 robots get to everything from their new places.', 'main', 'r2');
    expect(its.desk.see.mock.calls).toEqual([['main', 'r2']]);
    // Where one is stuck at a line hangs on all who work there.
    its.wrong.splice(0, 3);
    its.look();
    expect(its.button().textContent).toBe('Find a place');
    its.button().click();
    expect([places.free.mock.calls.length, places.place.mock.calls]).toEqual([1, [['at-line-1']]]);
  });

  it('stays where there is no such place, which is said', async () => {
    const its = line(FAR);
    its.button().click();
    await its.answer('Found no place for it: can’t reach Belt.');
    expect([its.desk.note.mock.lastCall, its.desk.see.mock.calls, its.button().textContent]).toEqual([['Found no place for it: can’t reach Belt.', undefined], [], 'Find a place']);
  });

  it('is only shown when no place can be looked for', () => {
    const its = line(FAR);
    its.places.can.mockReturnValue(false);
    its.look();
    expect(its.button().textContent).toBe('Show it');
    its.button().click();
    expect([its.desk.show.mock.calls.length, its.places.free.mock.calls.length]).toEqual([1, 0]);
  });
});

describe('places of a line where something is left out', () => {
  const LEFT: Problem = { id: 'left:station-1', level: 'care', words: ['Only 86% of a car on ', { id: 'station-1' }, ' gets welded.'], eases: 'station-1' };

  it('get better all together, however many are shown', async () => {
    const its = line(LEFT), { places, desk: { note, see } } = its;
    expect([its.says(), its.button().textContent]).toEqual([['Only 86% of a car on Station gets welded.'], 'Find better places']);
    its.button().click();
    its.look();
    expect([places.ease.mock.calls, its.button().textContent, its.button().disabled]).toEqual([[['station-1', 'station-2']], 'Looking… 0 of 2', true]);
    places.looking = { at: ['station-1', 'station-2'], through: 1 };
    its.look();
    expect(its.button().textContent).toBe('Looking… 1 of 2');
    await its.answer('All of a car gets done on Station 2 now.', 'station-2');
    expect([note.mock.lastCall![0], see.mock.calls]).toEqual(['All of a car gets done on Station 2 now.', [['station-2']]]);
  });

  it('have no button once nothing better was found, and have one again when the stage has changed', async () => {
    const its = line(LEFT), { places } = its;
    places.worth = ['station-1'];
    its.button().click();
    its.look();
    expect(its.button().textContent).toBe('Looking…');
    places.worth = [];
    await its.answer('Found no better places for them.');
    expect([its.says(), its.button()]).toEqual([['Only 86% of a car on Station gets welded.'], undefined]);
    places.worth = ['station-1'];
    its.look();
    expect(its.button().textContent).toBe('Find better places');
  });

  it('wait while a place for a single robot is looked for', () => {
    const its = line(LEFT);
    its.places.looking = { at: ['main'], through: 0 };
    its.look();
    expect([its.button().textContent, its.button().disabled]).toEqual(['Find better places', true]);
  });
});
