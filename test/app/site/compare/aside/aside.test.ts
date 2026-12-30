/** Questions beside the page: a few at a time, each in a worker of its own that is gone afterwards. */
import { expect, it } from 'vitest';
import { Aside } from '@/app/site/compare/aside/aside';
import type { Answer } from '@/app/site/compare/aside/worker';
import type { Shelf } from '@/app/site/trial/open';
import type { Site } from '@/core/site/types';

const shelf = { robots: [] } as unknown as Shelf, site = (id: string): Site => ({ id, name: id, items: [] });

/** Workers that answer when they are told to. */
function office(many: number) {
  const all: { asked: { ask: string; of: { site: Site }; shelf: Shelf }; gone: boolean; says(a: Answer): void; breaks(): void }[] = [];
  const aside = new Aside(() => {
    const w = {
      onmessage: null as ((e: MessageEvent<Answer>) => void) | null, onerror: null as ((e: ErrorEvent) => void) | null,
      postMessage: (asked: unknown) => void all.push({ asked: asked as never, gone: false, says: (data) => w.onmessage!({ data } as MessageEvent<Answer>), breaks: () => w.onerror!({ message: '' } as ErrorEvent) }),
      terminate: () => void (mine().gone = true),
    }, at = all.length, mine = () => all[at];
    return w;
  }, many);
  return { aside, all, asked: () => all.map((w) => w.asked.of.site.id), at: () => all.filter((w) => !w.gone).length };
}
const settled = () => new Promise((r) => setTimeout(r));

it('asks a few at a time, in turn, and ends each worker once it has answered', async () => {
  const { aside, all, asked, at } = office(2), got: unknown[] = [];
  for (const id of ['a', 'b', 'c', 'd']) void aside.ask('place', { site: site(id), key: 'main' }, shelf).then((v) => got.push([id, v]));
  expect([asked(), at()]).toEqual([['a', 'b'], 2]);
  expect(all[0].asked).toEqual({ ask: 'place', of: { site: site('a'), key: 'main' }, shelf });
  all[1].says({ gives: 'no room' });
  await settled();
  expect([got, asked(), at(), all[1].gone]).toEqual([[['b', 'no room']], ['a', 'b', 'c'], 2, true]);
  all[0].says({ gives: 'x' });
  all[2].says({ gives: 'y' });
  await settled();
  expect([got.length, asked(), at()]).toEqual([3, ['a', 'b', 'c', 'd'], 1]);
});

it('hears how much of it is done until the answer comes', async () => {
  const { aside, all, at } = office(1), told: number[] = [];
  const asked = aside.ask('places', { site: site('a'), keys: ['main', 'r2'] }, shelf, undefined, (share) => told.push(share));
  for (const share of [0.1, 0.4]) all[0].says({ share });
  await settled();
  expect([told, at()]).toEqual([[0.1, 0.4], 1]);
  all[0].says({ gives: { main: 'no room' } });
  expect([await asked, at()]).toEqual([{ main: 'no room' }, 0]);
});

it('says when one fails, and goes on with the next', async () => {
  const { aside, all, asked } = office(1), got: string[] = [];
  for (const id of ['a', 'b', 'c']) aside.ask('place', { site: site(id), key: 'main' }, shelf).then((v) => got.push(`${id} ${v}`), (e: Error) => got.push(`${id} fails: ${e.message}`));
  all[0].says({ fails: 'out of memory' });
  all[1].breaks();
  all[2].says({ gives: 'fine' });
  await settled();
  expect([got, asked()]).toEqual([['a fails: out of memory', 'b fails: It stopped', 'c fine'], ['a', 'b', 'c']]);
});

it('ends them all when nobody wants to know any more, and can be asked again', async () => {
  const { aside, all, asked, at } = office(2), got: unknown[] = [];
  for (const id of ['a', 'b', 'c']) void aside.ask('place', { site: site(id), key: 'main' }, shelf).then((v) => got.push(v));
  aside.stop();
  // An answer that was on its way comes too late.
  all[0].says({ gives: 'late' });
  await settled();
  expect([got, asked(), at()]).toEqual([[], ['a', 'b'], 0]);
  void aside.ask('place', { site: site('d'), key: 'main' }, shelf).then((v) => got.push(v));
  all[2].says({ gives: 'here' });
  await settled();
  expect(got).toEqual(['here']);
});
