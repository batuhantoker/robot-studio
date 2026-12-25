/** Cartons are stored and picked by hand: into a flow rack from behind, out at its front, and on to a belt, where a robot adds those of a pallet. */
import { type Ready, arm, line, spot, thing } from './lay';

const WAY = { width: 0.5, height: 0.6 };

export const storage: Ready = {
  id: 'storage',
  name: 'Storage aisle',
  items: [
    thing('hall-1', 0, 0, 0, { type: 'warehouse', length: 14.4, width: 10.4, height: 5.4, floor: 'green' }),
    thing('gate-1', -7.2, -3.4, 180, { stands: 'wall', width: 2.5, height: 2.8 }),
    thing('rack-1', -2.6, 4.3, -90, { bays: 2, wide: 3, look: 3 }),
    thing('rack-2', 3.6, 4.3, -90, { bays: 2, wide: 3, look: 6 }),
    thing('rack-3', -6.3, 0.6, 0, { bays: 1, wide: 3, look: 5 }),
    thing('lane-1', 0, 0, 0, { width: 1.8 }, [[-4.2, 2.4], [6.8, 2.4]]),
    ...line(spot(-3.4, -0.6, 90), ['infeed-1', { ...WAY, every: 12 }], ['rollers-1', { ...WAY, length: 1.6 }]),
    thing('shelf-1', 0.4, 0.4, -90, { type: 'flow', bays: 2, boxes: 'carton', filled: 60 }),
    thing('carrier-1', -2, 2, 0, { from: 'rollers-1', to: 'shelf-1', look: 3 }),
    thing('carrier-2', 1, -1, 0, { from: 'shelf-1', to: 'belt-1', look: 8 }),
    ...line(spot(3.2, -1.6), ['belt-1', { ...WAY, length: 1.5 }], ['outfeed-1', WAY]),
    thing('pallet-1', -5.4, -1.6, 0, { look: 4 }),
    // The robot stands between a pallet and the belt.
    thing('pallet-2', 3.9, -3.3, 90, { cartons: 2, look: 6, swap: true }),
    thing('passer-1', 0, 0, 0, { look: 7 }, [[-6, -4.2], [6, -4.2], [6, 2.4], [-4, 2.4]]),
  ],
  robots: [arm('armor-fanuc-crx20ia-l', 'vacuum_pad', spot(3.63, -2.57), { from: 'pallet-2', to: 'belt-1', stand: 0.6 })],
  seconds: [arm('armor-kawasaki-rs025n', 'vacuum_pad', spot(3.45, -2.34), { from: 'pallet-2', to: 'belt-1', stand: 0.5 })],
  places: [spot(3.9, -2.3), spot(-0.4, -1.8, 90), spot(-2, -3, 90), spot(4.6, 0.4)],
};
