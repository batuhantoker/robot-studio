/** How far on a product is, and one of another kind that takes its place. */
import { describe, expect, it } from 'vitest';
import { productOf } from '@/core/site/products/all';
import { CAR } from '@/core/site/products/car/car';
import { made } from '@/core/site/products/made/make';
import type { Product } from '@/core/site/products/product';
import { comesAs, doneAs, hasHad, stateAs, upTo } from '@/core/site/products/steps';

const CABINET = productOf('cabinet'), mass = 1;
const PACK = made('pack', { name: 'Pack', parts: { tray: { size: [1, 1, 0.1], at: [0, 0, 0], mass }, lid: { size: [1, 1, 0.1], at: [0, 0, 0.1], mass } } });

it('comes onto its line with all that is welded first, or with its first part', () => {
  expect([CAR, CABINET, PACK].map(comesAs)).toEqual(['roof', 'wall-right', 'tray']);
});

it('has had its paint in whatever color, and nothing that isn’t written down', () => {
  expect([['painted-gray'], ['painted'], ['primed'], []].map((done) => hasHad(done, 'painted'))).toEqual([true, true, false, false]);
  expect([hasHad(['door'], 'door'), hasHad(['painted-gray'], 'door')]).toEqual([true, false]);
});

describe('another product in its place', () => {
  const as = (from: Product, to: Product, ...states: string[]) => states.map((state) => stateAs(from, state, to));

  it('has had the same done to the whole, and as large a share of its parts on', () => {
    expect(as(CAR, CABINET, 'floor', 'roof', 'welded', 'tailgate', 'primed', 'painted', 'bumper-rear', 'wheel-rear-right', 'checked')).toEqual(['frame', 'wall-right', 'welded', 'welded', 'primed', 'painted', 'back', 'door', 'checked']);
    // A primed car has its doors on, and one that is only welded has none.
    expect(as(CABINET, CAR, 'frame', 'wall-right', 'welded', 'primed', 'back', 'door', 'checked')).toEqual(['floor', 'roof', 'welded', 'primed', 'bumper-rear', 'wheel-rear-right', 'checked']);
    expect(doneAs(CABINET, upTo(CABINET, 'welded'), CAR)).toEqual(upTo(CAR, 'welded'));
    expect(doneAs(CABINET, upTo(CABINET, 'primed'), CAR)).toEqual(upTo(CAR, 'primed'));
  });

  it('has only its first part where nothing is welded or painted, until others have their coats, and is finished with them', () => {
    expect(as(CAR, PACK, 'floor', 'roof', 'tailgate', 'painted', 'wheel-rear-right', 'checked')).toEqual(['tray', 'tray', 'tray', 'tray', 'lid', 'checked']);
    expect([['tray'], ['tray', 'lid'], ['tray', 'lid', 'checked']].map((done) => doneAs(PACK, done, CABINET))).toEqual([upTo(CABINET, 'wall-right'), upTo(CABINET, 'door', 'gray'), upTo(CABINET, 'checked', 'gray')]);
    // Primed and painted, but nobody welds it.
    const BOX = made('box', { name: 'Box', parts: PACK.data!.parts, steps: ['tray', 'primed', 'painted', 'lid'] });
    expect(as(CAR, BOX, 'roof', 'welded', 'primed', 'wheel-rear-right', 'checked')).toEqual(['tray', 'tray', 'primed', 'lid', 'lid']);
  });

  it('is never there without its first part', () => {
    expect([doneAs(CAR, ['floor'], PACK), doneAs(CAR, [], PACK)]).toEqual([['tray'], []]);
  });

  it('keeps its color, and what was left out on the way stays undone', () => {
    const missing = upTo(CAR, 'tailgate').filter((s) => s !== 'bonnet');
    expect(doneAs(CAR, missing, CAR)).toEqual(missing);
    expect(doneAs(CAR, upTo(CAR, 'bumper-rear', 'red'), CABINET)).toEqual(upTo(CABINET, 'back', 'red'));
    expect(doneAs(CAR, [...upTo(CAR, 'welded'), 'checked'], CABINET)).toEqual([...upTo(CABINET, 'welded'), 'checked']);
  });
});
