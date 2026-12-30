/** How far on a unit is at each place of its line, and what becomes of those that are on it once something else is built. */
import { describe, expect, it } from 'vitest';
import { type Good, newGood } from '@/core/site/goods';
import { layout } from '@/core/site/layout';
import { reached, turns } from '@/core/site/line/along';
import { knows, productOf } from '@/core/site/products/all';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import { upTo } from '@/core/site/products/steps';
import type { Settings } from '@/core/site/types';
import { chain, item, site } from '../../../support/site/made';

const PLACES = ['linestart-1', 'station-1', 'station-2', 'tunnel-1', 'station-3', 'tunnel-2', 'station-4', 'lineend-1'];
/** Welded, two pieces put on that wait for the paint, primed, painted, dried, and two more pieces; whoever is there has these tools. */
function line(product = 'cabinet', { fits = 'panel_gripper', what = 'wall-right' } = {}) {
  const set = { product }, robot = (key: string, on: string, more: Settings) => ({ key, at: { x: 0, y: 9, yaw: 0 }, set: { on, ...more } });
  const things = chain({ x: 0, y: 0, yaw: 0 }, ['linestart-1', { ...set, what }], ['station-1', set], ['station-2', set], ['tunnel-1', { ...set, type: 'primer' }], ['station-3', set], ['tunnel-2', { ...set, type: 'oven' }], ['station-4', set], ['lineend-1', set]);
  return layout({
    ...site(...things, item('hangers-1', 0, 20, 0, { ...set, brings: 'right-pieces' }), item('station-9', 0, 40, 0, set)),
    robots: [robot('main', 'station-1', { tool: 'weld_gun' }), robot('r2', 'station-3', { tool: 'spray_gun' }), robot('r3', 'station-4', { tool: fits, from: 'hangers-1' }), robot('r4', 'station-9', { tool: 'weld_gun' })],
  });
}
const CABINET = productOf('cabinet');
const names = (of: ReturnType<typeof line>, isThrough?: boolean) => PLACES.map((id) => reached(of, id, isThrough).map((i) => CABINET.steps[i]).join());

describe('how far on a unit is along its line', () => {
  it('has all that is done to it on the way, and nothing that is still to come', () => {
    expect(names(line())).toEqual(['frame,frame', 'wall-right,wall-right', 'welded,welded', 'welded,welded', 'primed,primed', 'painted,painted', 'painted,painted', 'back,checked']);
  });

  it('has what is done at a place once it only rolls on from there', () => {
    expect(names(line(), true)).toEqual(['wall-right,wall-right', 'welded,welded', 'welded,welded', 'primed,primed', 'painted,painted', 'painted,painted', 'back,checked', 'back,checked']);
  });
});

it('a line that comes round to where it starts has an end for all that', () => {
  const { next, from, ...of } = line(), [first, last] = [{ item: 'linestart-1', port: 'in' }, { item: 'lineend-1', port: 'out' }];
  expect(names({ ...of, next: new Map(next).set('lineend-1.out', first), from: new Map(from).set('linestart-1.in', last) })[2]).toBe('back,checked');
});

describe('a unit on a line that something else is built on from now on', () => {
  const car = (what: string, state: string): Good => ({ ...newGood(what), done: upTo(productOf(what), state, 'red') });
  const now = (at: string, unit: Good, isThrough = false, of = line()): Good => (turns(of, at, unit, isThrough), unit);

  it('is as far on as one that came all the way, in the color that it had', () => {
    // A car is painted before its glass goes on, and has no wheels there yet.
    expect(now('station-4', car('car', 'windscreen'))).toMatchObject({ what: 'cabinet', done: upTo(CABINET, 'painted', 'red') });
    expect(now('lineend-1', car('car', 'windscreen')).done).toEqual(upTo(CABINET, 'back', 'red'));
    // It never came through the paint, which this line has all the same.
    expect(now('station-4', car('battery', 'module-4')).done).toEqual(upTo(CABINET, 'painted', CABINET.colours[0]));
  });

  it('has nothing on that is still to come, and what is done there only if it is through with that', () => {
    const late = () => car('car', 'wheel-rear-right');
    expect([now('station-1', late()), now('station-1', late(), true), now('station-3', late())].map(({ done }) => done.at(-1))).toEqual(['wall-right', 'welded', 'primed']);
  });

  it('keeps all that nobody does on this line, as far as it had it', () => {
    // No one brings the door.
    expect(now('lineend-1', car('car', 'checked')).done).toEqual(upTo(CABINET, 'checked', 'red'));
  });

  it('counts on nobody who couldn’t do it', () => {
    expect(now('lineend-1', car('battery', 'tray'), false, line('cabinet', { fits: 'wheel_gripper' })).done.at(-1)).toBe('painted-gray');
  });

  it('is just as it was where that is only another shape of the same', () => {
    const data: OwnData = { like: 'car', name: 'SUV' }, suv = idOf(data);
    knows({ [suv]: data });
    const unit = { ...car('car', 'welded'), done: [...upTo(productOf('car'), 'welded'), 'door-rear-left'] }, { done } = unit;
    expect(now('station-1', unit, false, line(suv))).toMatchObject({ what: suv, done });
  });
});
