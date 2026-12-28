/** Which arms are tried and when, with a stand-in for the workers that try them. */
import { describe, expect, it, vi } from 'vitest';
import type { Asks } from '@/app/site/compare/aside/answers';
import { Comparison, MANY, type Listed, busyIn, triedIn } from '@/app/site/compare/comparison';
import type { Tried } from '@/app/site/compare/tried';
import type { Shelf } from '@/app/site/trial/open';
import type { Need } from '@/core/site/robots/spot/needs';
import type { Site } from '@/core/site/types';
import { away, feed } from '../../../support/site/arms';
import { item, site } from '../../../support/site/made';

/** From the cheapest to the dearest, then one that nobody knows a price of. */
const ARMS = ['armor-dobot-cr5', 'armor-ur10e', 'armor-kuka-kr16', 'armor-kawasaki-rs080n', 'armor-par6'];
const MORE = [...ARMS, 'armor-ur15', 'armor-ur16e', 'armor-doosan-m1013', 'armor-fanuc-crx10ia', 'armor-kuka-kr3', 'armor-kuka-kr6', 'armor-kawasaki-rs025n', 'armor-kawasaki-rs013n', 'armor-abb-irb120', 'armor-staubli-rx160'];
const shelf = (ids = ARMS) => ({ robots: ids.map((id, i) => ({ id, title: id.replace('armor-', ''), size_mb: i + 1 })) }) as unknown as Shelf;
const stage: Site = { ...site(...feed(8), ...away(2, 0.6, 0.5)), robots: [{ key: 'main', entry: 'cad:armor-ur10e&tool=vacuum_pad', at: { x: 0, y: 0, yaw: 0 }, set: { from: 'belt-1', to: 'belt-2' } }] };
const NEEDS = [{}] as Need[], settled = () => new Promise<void>((r) => setTimeout(r));

/** Answers when it is told to. */
function office() {
  const asked: { ask: string; of: Record<string, unknown>; begins(): void; says(gives: unknown): Promise<void>; fails(why: string): Promise<void> }[] = [], stop = vi.fn();
  const ask = ((kind: string, of: Record<string, unknown>, _: Shelf, begins = () => {}) => new Promise((done, fail) => {
    asked.push({ ask: kind, of, begins, says: (gives: unknown) => (done(gives as never), settled()), fails: (why: string) => (fail(new Error(why)), settled()) });
  })) as <K extends keyof Asks>(ask: K, of: Asks[K]['of']) => Promise<Asks[K]['gives']>;
  return { asked, stop, ask };
}
function begun(ids = ARMS, here: string | null = 'armor-kuka-kr16') {
  const aside = office(), changed = vi.fn(), all = new Comparison(aside, changed);
  void all.start(stage, shelf(ids), 'main', here);
  return { all, changed, ...aside };
}
const goes = (arms: Listed[]) => arms.map(({ title, goes: g }) => `${title} ${typeof g === 'object' ? ('fails' in g ? 'fails' : 'done') : g ?? '-'}`);
const did = (arm: string) => ({ arm, title: arm, rate: 100 }) as unknown as Tried;

describe('a comparison', () => {
  it('begins with what the job asks for, and then has the cheapest first', async () => {
    const { all, asked, changed } = begun();
    expect(all.now).toMatchObject({ key: 'main', tool: 'vacuum_pad', does: 'from Belt to Belt 2', needs: null, arms: [], out: [] });
    expect(asked.map((a) => [a.ask, a.of.arms])).toEqual([['job', [...ARMS].sort()]]);
    changed.mockClear();
    await asked[0].says({ needs: NEEDS, out: { 'armor-dobot-cr5': 'A box is too heavy for it' } });
    expect(all.now!.out).toEqual([{ arm: 'armor-dobot-cr5', title: 'dobot-cr5', why: 'A box is too heavy for it' }]);
    expect(all.now!.arms.map((a) => [a.title, a.megabytes, a.payload])).toEqual([['ur10e', 2, 12.5], ['kuka-kr16', 3, 16], ['kawasaki-rs080n', 4, 80], ['par6', 5, 0.5]]);
    expect(all.now!.arms.map((a) => !!a.cost.unpriced)).toEqual([false, false, false, true]);
    expect(changed).toHaveBeenCalled();
  });

  it('tries the one that is there before the others, and says how far each is', async () => {
    const { all, asked, changed } = begun();
    await asked[0].says({ needs: NEEDS, out: {} });
    expect(asked.slice(1).map((a) => a.of.arm)).toEqual(['armor-kuka-kr16', 'armor-dobot-cr5', 'armor-ur10e', 'armor-kawasaki-rs080n', 'armor-par6']);
    expect(asked[1].of).toEqual({ site: stage, key: 'main', arm: 'armor-kuka-kr16', tool: 'vacuum_pad', needs: NEEDS, minutes: 10 });
    asked[1].begins();
    asked[2].begins();
    changed.mockClear();
    await asked[2].says(did('armor-dobot-cr5'));
    await asked[3].fails('out of memory');
    expect(changed).toHaveBeenCalledTimes(2);
    expect(goes(all.now!.arms)).toEqual(['dobot-cr5 done', 'ur10e fails', 'kuka-kr16 runs', 'kawasaki-rs080n waits', 'par6 waits']);
    expect([busyIn(all.now!).length, triedIn(all.now!).map((t) => t.arm)]).toEqual([3, ['armor-dobot-cr5']]);
  });

  it('also begins where nothing has to be brought, as with a part that is worked on all over', async () => {
    const { all, asked } = begun(), over: Site = { ...stage, items: [item('holder-1', 0, 0)], robots: [{ ...stage.robots![0], entry: 'cad:armor-ur10e&tool=spray_gun', set: { on: 'holder-1' } }] };
    void all.start(over, shelf(), 'main', null);
    expect([all.now!.tool, all.now!.does]).toEqual(['spray_gun', 'painting the part on Part holder']);
    await asked[1].says({ needs: [], out: { 'armor-dobot-cr5': 'Gets to no more than 80% of the part' } });
    expect([all.now!.out.length, asked.length - 2, all.now!.arms.length]).toEqual([1, 4, 4]);
  });

  it('takes some at a time, and more when it is asked to', async () => {
    const { all, asked } = begun(MORE, 'armor-kawasaki-rs080n');
    await asked[0].says({ needs: NEEDS, out: {} });
    const total = all.now!.arms.length;
    expect(total).toBeGreaterThan(MANY);
    expect([asked.length - 1, asked[1].of.arm, all.now!.arms.filter((a) => !a.goes).length]).toEqual([MANY, 'armor-kawasaki-rs080n', total - MANY]);
    all.more();
    expect([asked.length - 1, new Set(asked.slice(1).map((a) => a.of.arm)).size]).toEqual([total, total]);
    all.more();
    expect(asked.length - 1).toBe(total);
  });
});

it('can be left at those that were tried, and one that didn’t load can be tried again', async () => {
  const { all, asked, stop } = begun();
  await asked[0].says({ needs: NEEDS, out: {} });
  asked[1].begins();
  await asked[2].says(did('armor-dobot-cr5'));
  await asked[3].fails('offline');
  stop.mockClear();
  all.rest();
  expect([stop.mock.calls.length, goes(all.now!.arms), busyIn(all.now!)]).toEqual([1, ['dobot-cr5 done', 'ur10e fails', 'kuka-kr16 -', 'kawasaki-rs080n -', 'par6 -'], []]);
  all.again(all.now!.arms[1]);
  expect([asked.length, asked.at(-1)!.of.arm, goes(all.now!.arms)[1]]).toEqual([7, 'armor-ur10e', 'ur10e waits']);
  all.more();
  expect(asked.slice(7).map((a) => a.of.arm)).toEqual(['armor-kuka-kr16', 'armor-kawasaki-rs080n', 'armor-par6']);
});

describe('it says why there is nothing to compare', () => {
  it('where nothing comes, or it can’t be worked out', async () => {
    const [none, broken] = [begun(), begun()];
    await none.asked[0].says({ needs: [], out: {}, none: 'Nothing comes that it could take.' });
    await broken.asked[0].fails('offline');
    expect([none.all.now!.needs, none.asked.length, broken.all.now!.needs]).toEqual(['Nothing comes that it could take.', 1, 'That didn’t work out: offline']);
  });
});

it('is over when it is ended or begun again, whatever still comes', async () => {
  const { all, asked, stop, changed } = begun();
  await asked[0].says({ needs: NEEDS, out: {} });
  stop.mockClear();
  all.end();
  expect([all.now, stop.mock.calls.length]).toEqual([null, 1]);
  changed.mockClear();
  await asked[1].says(did('armor-kuka-kr16'));
  expect(changed).not.toHaveBeenCalled();
  void all.start(stage, shelf(), 'main', null);
  const first = asked.at(-1)!;
  void all.start(stage, shelf(MORE), 'main', null);
  expect(stop.mock.calls.length).toBe(3);
  await asked.at(-1)!.says({ needs: NEEDS, out: {} });
  const { length } = asked;
  await first.says({ needs: [], out: {} });
  expect([asked.length, all.now!.needs, busyIn(all.now!).length]).toEqual([length, NEEDS, MANY]);
});
