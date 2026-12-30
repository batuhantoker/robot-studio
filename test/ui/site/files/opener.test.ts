/** The button that opens a file, and what it says of one that can't be opened. */
import { expect, it, vi } from 'vitest';
import { opener } from '@/ui/site/files/opener';
import { Element, stubPage } from '../../../support/page/elements';

vi.mock('@/ui/widgets/icons', () => ({ ICON: {}, icon: () => new Element('i') }));
stubPage();

/** Reads each file with `read`, as if it was chosen by hand. */
function open(read: (file: File) => Promise<readonly string[]>) {
  const { els, told, clear } = opener('Open', 'Open one', read), [button, input] = els as unknown as [Element, Element & { files?: File[]; value: string }], box = told as unknown as Element;
  const choose = async (...names: string[]) => { input.files = names.map((name) => new File([], name)); input.value = 'C:/x'; input.does('change'); await vi.waitFor(() => expect(input.value).toBe('')); await new Promise((done) => setTimeout(done)); };
  return { button, input, clear, choose, says: () => (box.hidden ? null : box.children.map((c) => c.textContent)), box };
}

it('asks for a file, and says nothing once that is open', async () => {
  const read = vi.fn(async () => []), { button, input, choose, says } = open(read), asked = vi.fn();
  input.addEventListener('click', asked);
  button.click();
  expect(asked).toHaveBeenCalledOnce();
  await choose('a.json');
  // The dialog was closed without one.
  await choose();
  expect([read.mock.calls.length, says()]).toEqual([1, null]);
});

it('lists what is wrong, a few at a time, until it is closed or another one is opened', async () => {
  let wrong = ['One.', 'Two.'];
  const { choose, says, box, clear } = open(async () => wrong);
  await choose('a.json');
  expect(says()).toEqual(['a.json can’t be opened', 'One.', 'Two.']);
  box.children[0].children[1].click();
  expect(says()).toBeNull();
  wrong = Array.from({ length: 9 }, (_, i) => `${i}.`);
  await choose('b.json');
  expect(says()).toEqual(['b.json can’t be opened', '0.', '1.', '2.', '3.', '4.', '5.', 'And 3 more.']);
  clear();
  expect(says()).toBeNull();
  await choose('b.json');
  wrong = [];
  await choose('b.json');
  expect(says()).toBeNull();
});
