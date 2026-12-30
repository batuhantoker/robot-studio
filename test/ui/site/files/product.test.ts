/** What a line builds, saved as a file and built the way one has it. */
import { beforeEach, expect, it, vi } from 'vitest';
import { productFile } from '@/app/site/file/product';
import { textOf } from '@/core/site/file/write';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import { productFiles } from '@/ui/site/files/product';
import { type Element, stubPage } from '../../../support/page/elements';
import { deskOf, thing } from '../../../support/site/desk';
import { buildable, chain } from '../../../support/site/made';

const saved = vi.hoisted((): [string, string][] => []);
vi.mock('@/ui/dom/download', () => ({ download: (name: string, text: string) => void saved.push([name, text]) }));
vi.mock('@/ui/widgets/icons', async () => {
  const page = await import('../../../support/page/elements');
  return { ICON: {}, svg: () => '', icon: () => new page.Element('i') };
});
stubPage();

const PACK: OwnData = { name: 'Pack', parts: { tray: { size: [1, 1, 0.1], at: [0, 0, 0], mass: 5 }, lid: { size: [1, 1, 0.1], at: [0, 0, 0.1], mass: 1 } } };

function panel() {
  const { site, store } = deskOf(chain({ x: 0, y: 0, yaw: 0 }, ['linestart-1'], ['station-1'], ['lineend-1'])), note = vi.fn(), now = () => String(thing(store.state.site, 'station-1').set.product ?? 'car');
  const { els: [save, , input], told } = productFiles({ site, note }, 'station-1', () => ({ id: now(), own: store.state.site.products?.[now()] })), box = told as unknown as Element;
  const open = async (text: string, name = 'pack.json') => { Object.assign(input, { files: [new File([text], name)] }); (input as unknown as Element).does('change'); await new Promise((done) => setTimeout(done, 5)); };
  return { site, store, note, now, save: () => (save as unknown as Element).click(), open, says: () => (box.hidden ? null : box.children.map((c) => c.textContent)) };
}
let it_: ReturnType<typeof panel>;
beforeEach(() => {
  saved.length = 0;
  it_ = panel();
});

it('is built all along the line, in one step that can be undone', async () => {
  const { open, now, store, site, note } = it_, text = textOf({ products: { pack: PACK } });
  await open(text);
  expect([now(), store.state.site.items.map((i) => i.set.product), store.state.site.products]).toEqual([idOf(PACK), Array(3).fill(idOf(PACK)), { [idOf(PACK)]: PACK }]);
  expect(note).not.toHaveBeenCalled();
  await open(text);
  expect(note).toHaveBeenCalledWith('This is already built the way pack.json has it.');
  site.undo();
  expect([now(), site.canUndo()]).toEqual(['car', false]);
});

it('is saved as it is built there, and what comes back is the same', async () => {
  const { open, save, note, now } = it_;
  save();
  await open(textOf({ products: { pack: PACK } }));
  save();
  expect(saved).toEqual([['own-car.json', textOf(productFile('car'))], ['pack.json', textOf(productFile(idOf(PACK), PACK))]]);
  expect(note).toHaveBeenLastCalledWith('pack.json has all there is to change. Edit it as text, then open it here.');
  await open(saved[0][1]);
  await open(saved[1][1]);
  expect(now()).toBe(idOf(PACK));
});

it('stays as it is when something is wrong with the file, or its place is gone by then', async () => {
  const { open, says, now, site } = it_;
  await open('{ "builds": "bike" }', 'bike.json');
  expect([says(), now()]).toEqual([['bike.json can’t be opened', `builds is ${buildable()}, not “bike”.`], 'car']);
  site.remove('station-1');
  await open(textOf({ products: { pack: PACK } }));
  expect([says(), site.plant.layout.site.products]).toEqual([null, undefined]);
});
