/** The user's stages as files: opened beside the others, and saved without what only this browser has. */
import { beforeEach, expect, it, vi } from 'vitest';
import type { Site } from '@/core/site/types';
import type { Desk } from '@/ui/site/desk';
import { saveStage, stageOpener } from '@/ui/site/files/stage';
import { yours } from '@/ui/site/stages/open';
import { type Element, stubPage } from '../../../support/page/elements';
import { deskOf } from '../../../support/site/desk';
import { item, site } from '../../../support/site/made';
// After the desk, whose browser keeps nothing.
import { memory } from '../../../support/scene-store';

const saved = vi.hoisted((): [string, string][] => []);
vi.mock('@/ui/dom/download', () => ({ download: (name: string, text: string) => void saved.push([name, text]) }));
vi.mock('@/ui/widgets/icons', async () => {
  const page = await import('../../../support/page/elements');
  return { ICON: {}, svg: () => '', icon: () => new page.Element('i') };
});
stubPage();
beforeEach(() => {
  memory.clear();
  saved.length = 0;
});

function pane() {
  const { store, site: controller } = deskOf([]), note = vi.fn(), opened = vi.fn(), seeWork = vi.fn();
  controller.open({ ...site(item('bench-1')), id: 'a', name: 'My stage' });
  const desk = { store, site: controller, note, seeWork, start: (next: Site) => void controller.open(next) } as unknown as Desk, { els: [, input], told } = stageOpener(desk, opened), box = told as unknown as Element;
  const open = async (its: object, name = 'hall.json') => { Object.assign(input, { files: [new File([JSON.stringify(its)], name)] }); (input as unknown as Element).does('change'); await new Promise((done) => setTimeout(done, 5)); };
  return { desk, controller, note, opened, seeWork, open, names: () => yours(store.state.site).map((s) => s.name), now: () => store.state.site, says: () => (box.hidden ? null : box.children.map((c) => c.textContent)) };
}
const HALL = { things: { 'belt-1': { place: [0, 0] } } };

it('opens one as another stage of the user’s, with its work in view', async () => {
  const { open, names, now, note, opened, seeWork } = pane();
  await open(HALL);
  expect([names(), now().items.map((i) => i.id), opened.mock.calls.length, seeWork.mock.calls.length]).toEqual([['hall', 'My stage'], ['belt-1'], 1, 1]);
  expect(note).toHaveBeenCalledWith('Opened from hall.json. It is one of your stages now.');
});

it('puts a later state of the same file in the place of the one before, unless somebody has worked on that', async () => {
  const { open, names, now, controller } = pane(), more = (n: number) => ({ things: { ...HALL.things, [`bench-${n}`]: { place: [n, 3] } } });
  await open(HALL);
  await open(more(1));
  await open(more(2));
  expect([names(), now().items.map((i) => i.id)]).toEqual([['hall', 'My stage'], ['belt-1', 'bench-2']]);
  controller.change({ ...now(), name: 'Mine now' });
  await open(more(3));
  await open(more(4), 'other.json');
  controller.change({ ...now(), items: now().items.slice(1) });
  await open(more(5), 'other.json');
  expect(names()).toEqual(['other 2', 'other', 'hall', 'Mine now', 'My stage']);
});

it('leaves everything as it is when something is wrong with it', async () => {
  const { open, names, opened, says } = pane();
  await open({ things: { 'belt-1': {} } });
  expect([says(), names(), opened.mock.calls.length]).toEqual([['hall.json can’t be opened', 'belt-1 needs a place, as in "place": [x, y] or [x, y, turn], in metres and degrees.'], ['My stage'], 0]);
});

it('saves one, and says which of its robots can’t be in it', () => {
  const { desk, note } = pane(), at = { x: 0, y: 0, yaw: 0 }, own = { ...desk.store.state.library[0], id: 'mine:1', title: 'My arm', group: 'mine' as const }, hall: Site = { ...site(item('belt-1')), name: 'Hall B' };
  saveStage(desk, hall);
  expect([saved.map(([name]) => name), JSON.parse(saved[0][1]), note.mock.calls.length]).toEqual([['hall-b.json'], { name: 'Hall B', things: { 'belt-1': { place: [0, 0] } } }, 0]);
  desk.store.set({ library: [own, ...desk.store.state.library] });
  saveStage(desk, { ...hall, robots: [{ key: 'main', entry: 'mine:1', at }] });
  expect(note).toHaveBeenCalledWith('hall-b.json is without My arm, which is only in this browser.');
});
