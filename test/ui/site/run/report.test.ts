import { afterEach, expect, it, vi } from 'vitest';
import type { Item, Site } from '@/core/site/types';
import { type Watched, siteReport } from '@/ui/site/run/report';
import { type Element, stubPage } from '../../../support/page/elements';
import { type Worker, armAt, away, feed, runs, staffed } from '../../../support/site/arms';
import { chain, item, site } from '../../../support/site/made';

afterEach(() => void vi.unstubAllGlobals());

/** The panel of a stage; other stages can be opened, and it says what it shows after so many seconds: each list with its rows. */
function panel(items: Item[], ...workers: Worker[]) {
  stubPage();
  const plant = staffed(items, ...workers), state = { mode: 'stage', surroundings: { motion: true }, site: plant.layout.site };
  let render = () => {};
  const el = siteReport({
    store: { state, on() {} }, site: { plant, pick() {}, watch: (fn: () => void) => (render = fn) }, addOperator() {},
    robots: { robots: () => plant.layout.site.robots!.map(({ key }) => ({ key, name: `Robot ${key}` })), doing: () => null },
  } as unknown as Watched) as unknown as Element;
  const after = (seconds: number) => {
    runs(plant, seconds);
    render();
    return el.all('section').slice(1).map((s) => [s.children[0].children[0], ...s.all('site-flow').map((row) => row.children[0])].map((e) => e.textContent).join(', '));
  };
  const open = (next: Site) => {
    plant.refit(next);
    for (const { key, at } of next.robots!) plant.team.seat(key, armAt(at, { up: 0.5 }));
    state.site = next;
  };
  return { stage: plant.layout.site, after, open, words: () => el.textContent };
}

it('tells of every robot and thing again when a stage is opened once more', () => {
  const job = { from: 'belt-1', to: 'belt-2' }, { stage, after, open } = panel([...feed(), ...away(2, 0.4, 0.5)], { at: { x: 0, y: 0, yaw: 0 }, set: job }, { at: { x: 0, y: 1.2, yaw: 0 }, set: job }), was = after(1);
  expect(was).toEqual(['Robots, Robot main0 parts, Robot r20 parts', 'Line, Parts in1 part', 'Line 2, Parts out 20 parts']);
  expect(after(60)).not.toEqual(was);
  open({ ...site(item('bench-1', 3, 0)), id: 'mine', robots: [{ key: 'main', at: { x: 0, y: 0, yaw: 0 } }] });
  expect(after(1)).toEqual([]);
  open(stage);
  expect(after(1)).toEqual(was);
});

it('heads the list of everyone else with who they are', () => {
  const work = [...feed(), item('outfeed-9', 2)], who = (...more: Item[]) => panel([...work, ...more]).after(1).at(-1)!.split(',')[0];
  expect(who(item('passer-1', 0, 4))).toBe('People');
  expect(who(item('truck-1', 0, 6))).toBe('Trucks');
  expect(who(item('passer-1', 0, 4), item('truck-1', 0, 6))).toBe('People and trucks');
});

it('counts cars on a line for them, and tells of each place there', () => {
  const line = chain({ x: 0, y: 0, yaw: 0 }, ['linestart-1'], ['station-1', { wait: 5, first: 'roof' }], ['tunnel-1'], ['lineend-1']), cars = panel([...line.map((i) => (i.id === 'station-1' ? { ...i, name: 'Welding' } : i)), item('hangers-1', 0, 9)]);
  expect(cars.after(1)).toEqual(['Line, Line start1 car, Welding0 cars, Tunnel0 cars, Line end0 cars', 'On their own, Overhead conveyor0 pieces']);
  expect(cars.words()).toMatch(/Cars an hour.*One car takes–/);
  const parts = panel([...feed(), ...away(2, 0.4, 0.5)]);
  parts.after(1);
  expect(parts.words()).toMatch(/Parts an hour.*One part takes–/);
});
