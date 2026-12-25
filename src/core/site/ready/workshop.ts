/** A small workshop: a robot loads a press, people work at a lathe and a bench, and what they need is within a few steps. */
import { type Ready, arm, line, spot, thing } from './lay';

const LOW = { width: 0.3, height: 0.65 };

const JOB = { from: 'belt-1', at: 'press-1', to: 'belt-2', stand: 0.4 };

export const workshop: Ready = {
  id: 'workshop',
  name: 'Workshop',
  items: [
    thing('hall-1', 0, 0, 0, { length: 10.4, width: 8, height: 4 }),
    thing('lathe-1', -4.2, -0.6, 0, { cycle: 90 }),
    thing('trolley-1', -2.5, -2, 90, { load: 'bar', trays: 3 }),
    thing('operator-1', -3, -0.6, 180, { at: 'lathe-1', from: 'trolley-1', to: 'trolley-1', look: 1 }),
    ...line(spot(-2.9, 2.3), ['infeed-1', { ...LOW, what: 'blank', every: 10 }], ['belt-1', { ...LOW, length: 1.3 }]),
    thing('press-1', -0.9, 3.2, -90, { cycle: 17 }),
    ...line(spot(-0.2, 2.3), ['belt-2', { ...LOW, length: 1.2 }], ['outfeed-1', LOW]),
    thing('bench-1', 3.4, 3.45, -90, { length: 2, vice: true, lamp: true, panel: true }),
    thing('operator-3', 3.4, 2.7, 90, { at: 'bench-1', look: 6 }),
    thing('cabinet-1', -4.7, -2.35, 0, { type: 'drawers' }),
    thing('cabinet-2', -4.75, -3.22, 0, { type: 'doors' }),
    thing('shelf-1', -4.75, 2.3, 0, { bays: 1, load: 'blank', boxes: 'tote' }),
    thing('bench-2', 1, -0.4, 90, { length: 1.8, height: 0.6 }),
    thing('trolley-2', 2.6, -0.4, 0, { load: 'blank' }),
    thing('area-1', 1, 0.62, 0, { length: 1.8, width: 1.2, color: 'blue' }),
  ],
  robots: [arm('armor-doosan-m1013', 'parallel', spot(-0.85, 2.15, 90), JOB)],
  seconds: [arm('armor-kawasaki-rs013n', 'parallel', spot(-0.85, 2.15, 90), JOB)],
  places: [spot(1, 0.4), spot(-1, -0.4), spot(3, -2.2, 90), spot(-1, -2.6, 90)],
};
