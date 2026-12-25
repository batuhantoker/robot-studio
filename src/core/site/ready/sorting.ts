/** Small boxes and totes come in on two lines and are checked on one; then each kind goes its own way out. */
import { type Ready, into, line, port, spot, thing } from './lay';

const WAY = { width: 0.6, height: 0.6, speed: 0.4 }, HIGH = { ...WAY, height: 1 }, TURN = { ...WAY, side: 'right', radius: 0.8 };
const main = line(spot(-4.3, 1.8), ['infeed-1', { ...WAY, what: 'box', every: 5 }], ['belt-1', { ...WAY, length: 1 }], ['merge-1', WAY], ['belt-2', { ...WAY, length: 2.4 }], ['inspection-1', { ...WAY, side: 'right', bad: 8 }],
  ['curve-1', TURN], ['belt-6', { ...WAY, length: 0.8 }], ['split-1', { ...WAY, side: 'right', sends: 'tote' }], ['belt-3', { ...WAY, length: 0.5 }], ['outfeed-1', WAY]);

export const sorting: Ready = {
  id: 'sorting',
  name: 'Sorting line',
  items: [
    thing('hall-1', 0, 0, 0, { type: 'warehouse', length: 13.4, width: 10, height: 4.5, floor: 'grey' }),
    thing('gate-1', -6.7, -3.4, 180, { stands: 'wall', width: 2.2, height: 2.8 }),
    thing('lane-1', 0, 0, 0, { color: 'white' }, [[-6.4, -3.4], [5.6, -3.4], [5.6, 2.4]]),
    ...main,
    // Totes start higher up and come down to the others.
    ...into(port(main, 'merge-1', 'side'), ['infeed-2', { ...HIGH, what: 'tote', every: 12 }], ['slope-1', { ...HIGH, rise: -0.4, length: 2.7 }], ['curve-2', { ...TURN, angle: '45' }]),
    ...line(port(main, 'split-1', 'side'), ['curve-3', { ...TURN, angle: '45' }], ['belt-4', { ...WAY, length: 2.4 }], ['outfeed-2', WAY]),
    // What is turned down is put right at the bench.
    ...line(port(main, 'inspection-1', 'side'), ['belt-5', { ...WAY, length: 0.9 }]),
    thing('bench-1', 0.6, -0.5, 90, { length: 1.3, lamp: true }),
    thing('operator-1', 0.6, 0.25, -90, { at: 'bench-1', from: 'belt-5', to: 'belt-4', look: 4 }),
    thing('operator-2', 2.5, 2.9, -90, { at: 'inspection-1', look: 2 }),
    thing('passer-1', 0, 0, 0, { look: 8 }, [[-5.2, -3.4], [5.6, -3.4], [5.6, 2]]),
    thing('rack-1', 4.9, 4.15, -90, { bays: 1, wide: 3, gap: 1.2, look: 2 }),
  ],
  places: [spot(-0.9, 1.06), spot(-3.4, 0.3), spot(-3.4, -1.6), spot(1.6, -4.4)],
};
