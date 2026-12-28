/** Car hoods are made ready: one robot sands them, one paints them in a cell of its own, and one measures them. */
import { type Ready, arm, spot, thing } from './lay';

const HOOD = { part: 'hood', length: 1.1, width: 0.8, lean: 45, low: 0.6 };

export const finishing: Ready = {
  id: 'finishing',
  name: 'Finishing',
  items: [
    thing('hall-1', 0, 0, 0, { length: 12.4, width: 7.6, height: 4.5, floor: 'grey' }),
    thing('holder-1', -3.7, 1.4, -90, { ...HOOD, every: 15 }),
    thing('area-1', -3.7, 0.9, 0, { length: 2.4, width: 2.4, color: 'blue' }),
    thing('holder-2', 0.4, 1.7, -90, { ...HOOD, every: 20 }),
    thing('fence-1', 0, 0, 0, { height: '2', door: 'none' }, [[-1.9, -0.9], [-1.9, 2.9], [2, 2.9], [2, -0.9]]),
    thing('curtain-1', 0.05, -0.9, -90, { width: 3.7 }),
    thing('sign-1', -1.9, -1.2, -90, { what: 'robot' }),
    thing('holder-3', 4.2, 1.4, -90, { ...HOOD, every: 15 }),
    thing('area-2', 4.2, 0.9, 0, { length: 2.4, width: 2.4, color: 'blue' }),
    thing('bench-1', -5.6, -0.6, 0, { length: 1.8, panel: true, lamp: true }),
    thing('operator-1', -4.9, -0.6, 180, { at: 'bench-1', look: 6 }),
    thing('cabinet-1', -5.75, 2.4, 0, { type: 'doors' }),
    thing('trolley-1', -2.9, 3.1, 0, { load: 'box', trays: 3 }),
    thing('passer-1', 0, 0, 0, { look: 5, walks: 'back' }, [[-4.6, -2.4], [5.2, -2.4]]),
  ],
  robots: [arm('armor-ur5e', 'sander', spot(-3.7, 0.8, 90), { on: 'holder-1', speed: 150, stand: 1.2 }), arm('armor-fanuc-p350ia', 'spray_gun', spot(-0.8, 0.8), { on: 'holder-2' }), arm('armor-abb-crb15000', 'scanner', spot(4.2, 0.7, 90), { on: 'holder-3', stand: 0.7 })],
  seconds: [arm('armor-doosan-m1013', 'sander', spot(-3.5, 0.6, 90), { on: 'holder-1', speed: 150, stand: 1.2 }), arm('armor-kawasaki-rs013n', 'spray_gun', spot(0.7, 0.8), { on: 'holder-2', stand: 1.1 }), arm('armor-abb-crb15000', 'scanner', spot(4.2, 0.7, 90), { on: 'holder-3', stand: 0.7 })],
  places: [spot(-2.6, -1.4), spot(-0.6, -2.6, 90), spot(2.6, -2.6, 90), spot(4.4, -1.4, 90)],
};
