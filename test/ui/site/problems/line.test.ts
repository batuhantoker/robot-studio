/** The line that says what is wrong on the stage, and what its button does. */
import { describe, expect, it, vi } from 'vitest';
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
  const { store, site, robots } = deskOf([item('belt-1', 3)]), host = document.createElement('div') as unknown as Element, answers: ((a: { says: string; moved: boolean }) => void)[] = [];
  const trials = { looking: null as string | null, can: vi.fn(() => true), place: vi.fn((key: string) => { trials.looking = key; return new Promise((done) => void answers.push((a) => { trials.looking = null; done(a); })); }) };
  const desk = { store, site, robots, trials, blame: vi.fn(), show: vi.fn(), see: vi.fn(), note: vi.fn(), point: vi.fn() }, mend = vi.fn(() => ({ ...store.state.site, name: 'Better' }));
  let look = () => {};
  vi.spyOn(site, 'watch').mockImplementation((fn) => void (look = fn));
  mountProblems(host as unknown as HTMLElement, desk as unknown as Desk, { look: () => wrong, mend } as unknown as Wrong);
  look();
  const button = () => host.all('tb')[0] as Element & { disabled: boolean }, says = () => host.all('site-problem').map((e) => e.children[1].children[0].textContent);
  const answer = async (says: string, moved: boolean) => {
    answers.shift()!({ says, moved });
    await new Promise((r) => setTimeout(r));
    look();
  };
  return { desk, trials, mend, wrong, look: () => look(), says, button, answer };
}

describe('the line for what is wrong', () => {
  it('shows the worst, and nothing once it is put right', () => {
    const its = line({ ...FAR, seeks: undefined });
    expect([its.says(), its.button().textContent]).toEqual([['Robot main can’t reach Belt.'], 'Show it']);
    its.button().click();
    expect([its.desk.show.mock.calls, its.trials.place.mock.calls]).toEqual([[['main', 'belt-1']], []]);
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
    expect([its.trials.place.mock.calls, its.button().textContent, its.button().disabled]).toEqual([[['main']], 'Looking…', true]);
    await its.answer('It stands where it does its job best now.', true);
    expect([note.mock.lastCall![0], see.mock.calls, its.button().disabled]).toEqual(['It stands where it does its job best now.', [['main']], false]);
    note.mock.lastCall![1].run();
    expect(undo).toHaveBeenCalledOnce();
  });

  it('stays where there is no such place, which is said', async () => {
    const its = line(FAR);
    its.button().click();
    await its.answer('Found no place for it: can’t reach Belt.', false);
    expect([its.desk.note.mock.lastCall, its.desk.see.mock.calls, its.button().textContent]).toEqual([['Found no place for it: can’t reach Belt.', undefined], [], 'Find a place']);
  });

  it('is only shown when no place can be looked for', () => {
    const its = line(FAR);
    its.trials.can.mockReturnValue(false);
    its.look();
    expect(its.button().textContent).toBe('Show it');
    its.button().click();
    expect([its.desk.show.mock.calls.length, its.trials.place.mock.calls.length]).toEqual([1, 0]);
  });
});
