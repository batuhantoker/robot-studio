/** A small workshop: a press, a lathe and a bench with somebody at each, and what they need within a few steps. */
import { type Ready, line, spot, thing } from './lay';

const LOW = { width: 0.3, height: 0.65 };

export const workshop: Ready = {
  id: 'workshop',
  name: 'Workshop',
  items: [
    thing('hall-1', 0, 0, 0, { length: 10.4, width: 8, height: 4 }),
    thing('lathe-1', -4.2, -0.6, 0, { cycle: 90 }),
    thing('trolley-1', -2.5, -2, 90, { load: 'bar', trays: 3 }),
    thing('operator-1', -3, -0.6, 180, { at: 'lathe-1', from: 'trolley-1', to: 'trolley-1', look: 1 }),
    ...line(spot(-2.9, 2.3), ['infeed-1', { ...LOW, what: 'blank', every: 10 }], ['belt-1', { ...LOW, length: 1 }]),
    thing('press-1', -0.9, 3.2, -90, { cycle: 25 }),
    thing('operator-2', -0.9, 2, 90, { at: 'press-1', from: 'belt-1', to: 'belt-2', look: 5 }),
    ...line(spot(0, 2.3), ['belt-2', { ...LOW, length: 1 }], ['outfeed-1', LOW]),
    thing('bench-1', 3.4, 3.45, -90, { length: 2, vice: true, lamp: true, panel: true }),
    thing('operator-3', 3.4, 2.7, 90, { at: 'bench-1', look: 6 }),
    thing('cabinet-1', -4.7, -2.35, 0, { type: 'drawers' }),
    thing('cabinet-2', -4.75, -3.22, 0, { type: 'doors' }),
    thing('shelf-1', -4.75, 2.3, 0, { bays: 1, load: 'blank', boxes: 'tote' }),
    thing('bench-2', 1, -0.4, 90, { length: 1.8, height: 0.6 }),
    thing('trolley-2', 2.6, -0.4, 0, { load: 'blank' }),
    thing('area-1', 1, 0.62, 0, { length: 1.8, width: 1.2, color: 'blue' }),
  ],
  places: [spot(1, 0.4), spot(-1, -0.4), spot(3, -2.2, 90), spot(-1, -2.6, 90)],
};
