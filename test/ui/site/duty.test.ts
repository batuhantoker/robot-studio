/** The line over the bar of a mode that says who steers the robot in control, and hands it from one to the other. */
import { type Element, stubPage } from '../../support/page/elements';
import { deskOf } from '../../support/site/desk';
import { expect, it, vi } from 'vitest';
import type { Desk } from '@/ui/site/desk';
import { mountDuty } from '@/ui/site/duty';

stubPage();

function line() {
  const { store, site } = deskOf([]), stack = document.createElement('div') as unknown as Element, held = { good: {} };
  const says = { state: 'works', text: 'Loads CNC mill' }, worker = vi.spyOn(site.plant.team, 'worker').mockReturnValue({ held: null } as never);
  vi.spyOn(site.plant.team, 'says').mockReturnValue(says as never);
  mountDuty(stack as unknown as HTMLElement, { store, site } as unknown as Desk);
  const [el] = stack.children, buttons = () => el.children.filter((c) => c.tag.startsWith('button') && !c.hidden);
  return { store, el, holds: () => worker.mockReturnValue({ held } as never), text: () => (el.hidden ? null : el.children[1].textContent), buttons: () => (el.hidden ? [] : buttons().map((b) => b.textContent)), press: (name: string) => buttons().find((b) => b.textContent === name)!.click() };
}

it('shows only for a robot with a job, and in the stage builder only once it is off that', () => {
  const { store, text } = line();
  expect(text()).toBeNull();
  store.set({ duty: 'on' });
  expect(text()).toBeNull();
  store.set({ mode: 'pose' });
  expect(text()).toBe('At work Loads CNC mill');
  store.set({ mode: 'stage', duty: 'off' });
  expect(text()).toBe('In your hands Its work waits');
});

it('takes it over and sends it back, and there is nothing to steer it with in Workspace', () => {
  const { store, text, buttons, press, holds } = line();
  store.set({ duty: 'on', mode: 'workspace' });
  expect(buttons()).toEqual([]);
  store.set({ mode: 'ik' });
  expect(buttons()).toEqual(['Take over']);
  holds();
  press('Take over');
  expect([store.state.duty, text(), buttons()]).toEqual(['off', 'In your hands It keeps what it holds', ['Back to work']]);
  press('Back to work');
  expect([store.state.duty, buttons()]).toEqual(['on', ['Take over']]);
});

it('says what a robot in hand has stopped short of, and lets a paused stage run', () => {
  const { store, text, buttons, press } = line();
  store.set({ duty: 'off', mode: 'motion', stopped: { robots: ['main'], contact: { a: 'wrist', b: 'CNC mill' }, thing: 'mill-1' } });
  expect(text()).toBe('In your hands Stopped short of CNC mill');
  store.set({ duty: 'on', stopped: null, surroundings: { ...store.state.surroundings, motion: false } });
  expect([text(), buttons()]).toEqual(['At work The stage is paused', ['Run', 'Take over']]);
  press('Run');
  expect([store.state.surroundings.motion, text(), buttons()]).toEqual([true, 'At work Loads CNC mill', ['Take over']]);
});
