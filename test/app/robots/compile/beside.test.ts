/** Workers that compile robots: a few at a time, gone as soon as they aren't needed, and kept for a robot that is being changed. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Beside } from '@/app/robots/compile/beside';
import type { Robots } from '@/app/robots/compile/files';
import type { Answer } from '@/app/robots/compile/worker';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const robot = (id: string): Robots => ({ files: new Map([[id, new Map()]]), entry: `${id}/x.xml` }), one = (n: number) => ({ bytes: new Uint8Array([n]) });

/** Workers that answer when they are told to; `all` is every one there ever was. */
function shop(many: number) {
  const all: { asked: string[]; gone: boolean; says(a: Answer): void; breaks(): void }[] = [], got: string[] = [];
  const beside = new Beside(() => {
    const its = { asked: [] as string[], gone: false, says: (data: Answer) => w.onmessage!({ data } as MessageEvent<Answer>), breaks: () => w.onerror!({} as ErrorEvent) };
    const w = {
      onmessage: null as ((e: MessageEvent<Answer>) => void) | null, onerror: null as ((e: ErrorEvent) => void) | null,
      postMessage: (of: unknown) => void its.asked.push((of as Robots).entry[0]), terminate: () => void (its.gone = true),
    };
    all.push(its);
    return w;
  }, many, 1000);
  const ask = (id: string) => void beside.compile(robot(id)).then((b) => got.push(`${id} ${b?.bytes[0] ?? 'none'}`), (e: Error) => got.push(`${id} ${e.message}`));
  return { all, got, ask, there: () => all.map((w) => `${w.asked.join('')}${w.gone ? ' gone' : ''}`), settled: () => vi.advanceTimersByTimeAsync(0) };
}

it('has a worker for each robot, a few at a time, that goes with its answer', async () => {
  const { all, got, ask, there, settled } = shop(2);
  for (const id of ['a', 'b', 'c']) ask(id);
  expect(there()).toEqual(['a', 'b']);
  all[1].says({ gives: one(2) });
  await settled();
  expect([there(), got]).toEqual([['a', 'b gone', 'c'], ['b 2']]);
  all[0].says({ gives: one(1) });
  all[2].says({ gives: one(3) });
  await settled();
  expect([there(), got]).toEqual([['a gone', 'b gone', 'c gone'], ['b 2', 'a 1', 'c 3']]);
});

it('keeps the one whose robot is changed again and again, until nobody has for a while', async () => {
  const { all, ask, there, settled } = shop(2);
  ask('a');
  all[0].says({ gives: one(1) });
  for (let k = 0; k < 3; k++) {
    ask('a');
    await vi.advanceTimersByTimeAsync(900);
    all[1].says({ gives: one(k) });
    await vi.advanceTimersByTimeAsync(900);
  }
  expect(there()).toEqual(['a gone', 'aaa']);
  await vi.advanceTimersByTimeAsync(200);
  expect(there()).toEqual(['a gone', 'aaa gone']);
  // It makes room for another robot sooner than that.
  ask('a');
  all[2].says({ gives: one(1) });
  ask('b');
  ask('c');
  await settled();
  expect(there().slice(2)).toEqual(['a gone', 'b', 'c']);
});

it('says what is wrong with a robot, and gives nothing when a worker breaks', async () => {
  const { all, got, ask, there, settled } = shop(1);
  for (const id of ['a', 'b', 'c']) ask(id);
  all[0].says({ fails: 'XML Error' });
  all[1].breaks();
  all[2].says({ gives: one(3) });
  await settled();
  expect([got, there()]).toEqual([['a XML Error', 'b none', 'c 3'], ['a gone', 'b gone', 'c gone']]);
});
