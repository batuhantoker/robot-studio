/** When a panel can go onto a car, and what the car has once it is on. */
import { describe, expect, it } from 'vitest';
import type { Good } from '@/core/site/goods';
import { craftOf } from '@/core/site/line/crafts/all';
import type { Fitting } from '@/core/site/line/crafts/fit';
import { productOf } from '@/core/site/products/all';
import { CAR } from '@/core/site/products/car/car';
import { PANELS, type PanelId } from '@/core/site/products/car/panels';
import type { Step } from '@/core/site/products/car/steps';
import { upTo } from '@/core/site/products/steps';

const FIT = craftOf(CAR, 'fit') as Fitting, PIECES = CAR.pieces;
const car = (done: readonly string[]): Good => ({ id: 'g1', what: 'car', size: [4, 1.7, 1.4], mass: 200, done: [...done], on: 'station-1', by: null, at: { x: 0, y: 0, z: 0, yaw: 0 } });
const wanted = (...done: string[]): string[] => PIECES.filter((_, i) => FIT.wants(car(done), i));
const upon = (step: Step): string[] => wanted(...upTo(CAR, step));

describe('putting panels on', () => {
  it('needs what a panel is fixed to', () => {
    expect(wanted()).toEqual(['floor']);
    expect(wanted('floor')).toEqual(['side-left', 'side-right']);
    expect(wanted('floor', 'side-left')).toEqual(['side-right']);
    expect(wanted('floor', 'side-left', 'side-right')).toEqual(['roof']);
    expect(upon('roof')).toEqual([]);
    expect(upon('welded')).toEqual(expect.arrayContaining(['door-front-left', 'door-rear-right', 'bonnet', 'tailgate']));
  });

  it('is done before the paint for bare sheet, and only once', () => {
    const doors = (all: string[]) => all.filter((what) => what.startsWith('door'));
    expect(doors(wanted(...upTo(CAR, 'welded'), 'door-front-left'))).toEqual(['door-front-right', 'door-rear-left', 'door-rear-right']);
    expect([doors(upon('primed')), doors(wanted(...upTo(CAR, 'welded'), 'primed')), doors(upon('painted'))]).toEqual([[], [], []]);
    expect(upon('painted')).toEqual(expect.arrayContaining(['windscreen', 'bumper-front', 'wheel-front-left']));
  });

  it('comes to windows once the doors are on that hold them', () => {
    const left = (...more: string[]) => wanted('floor', 'side-left', 'side-right', 'roof', 'welded', ...more).includes('windows-left');
    expect([left(), left('door-front-left'), left('door-front-left', 'door-rear-left')]).toEqual([false, false, true]);
  });

  it('goes on after the paint in whatever color, where a piece waits for that', () => {
    const cabinet = productOf('cabinet'), craft = craftOf(cabinet, 'fit'), door = cabinet.pieces.indexOf('door');
    const all = [upTo(cabinet, 'primed'), upTo(cabinet, 'painted'), upTo(cabinet, 'painted', 'gray')].map((done): Good => ({ ...car(done), what: 'cabinet' }));
    expect(all.map((unit) => craft.wants(unit, door))).toEqual([false, true, true]);
    expect([craft.lacks(all[0], [door]), craft.lacks(all[2], [cabinet.pieces.indexOf('back')])]).toEqual(['Cabinets aren’t painted yet', 'Cabinets have no mounting plate yet']);
  });

  it('gives the car that panel, right where it is held', () => {
    const one = car(upTo(CAR, 'welded')), i = PIECES.indexOf('bonnet');
    FIT.did(one, i);
    FIT.did(one, i);
    expect(one.done).toEqual([...upTo(CAR, 'welded'), 'bonnet']);
    expect([FIT.seam(i), FIT.at[i]]).toEqual(['bonnet', PANELS.bonnet.hold.p]);
    expect(PIECES).toHaveLength(Object.keys(PANELS).length);
    const [panel, pane, wheel] = ['bonnet', 'windscreen', 'wheel-rear-left'].map((what) => PIECES.indexOf(what)).map((k) => [FIT.time(k, 1), FIT.ahead(k)]);
    expect([panel[0] > 10, pane[0] > panel[0] + 15, wheel[0] > panel[0] + 3, pane[1] > panel[1] + 15, wheel[1] === panel[1]]).toEqual(Array(5).fill(true));
  });

  it('is one after the other in whatever order the panels come', () => {
    const one = car([]), order = ['floor', 'side-right', 'side-left', 'roof'] as PanelId[];
    for (const what of order) {
      expect(FIT.wants(one, PIECES.indexOf(what))).toBe(true);
      FIT.did(one, PIECES.indexOf(what));
    }
    expect(one.done).toEqual(order);
  });

  it('says why cars want none of them', () => {
    const why = (own: PanelId[], ...done: string[]) => FIT.lacks(car(done), own.map((what) => PIECES.indexOf(what))), panels: PanelId[] = ['door-front-left', 'bonnet'], bare = upTo(CAR, 'welded');
    expect([why(panels, ...upTo(CAR, 'roof')), why(panels, ...upTo(CAR, 'tailgate')), why(['door-front-left', 'door-rear-left'], ...upTo(CAR, 'tailgate')), why(['bonnet'], ...upTo(CAR, 'tailgate')), why(panels, ...bare, 'primed'), why(panels, ...bare, 'painted-red')])
      .toEqual(['Cars aren’t welded yet', 'Cars have these pieces already', 'Cars have their doors already', 'Cars have their hood already', 'Cars are primed already', 'Cars are painted already']);
    // What goes on after the paint isn't too late then.
    expect([why(['wheel-rear-left'], ...upTo(CAR, 'checked')), why(['windows-left'], ...bare, 'painted-red'), why(['roof'], 'floor'), why(['side-left'])])
      .toEqual(['Cars have their wheels already', 'Cars have no doors yet', 'Cars have no sides yet', 'Cars have no floor yet']);
  });
});
