/** Metal blocks and round bars are cut by a mill and a lathe, somebody at each; what they make rides past a check and out. */
import { type Ready, arm, line, spot, thing } from './lay';

const LOW = { width: 0.3, height: 0.6 }, BEND = { ...LOW, side: 'right', radius: 0.5 };

const JOB = { from: 'belt-1', at: 'mill-1', to: 'belt-5', stand: 0.6 };

export const machining: Ready = {
  id: 'machining',
  name: 'Machining line',
  items: [
    thing('hall-1', 0, 0, 0, { length: 13, width: 9.4, height: 4.5 }),
    thing('gate-1', -6.5, -3.2, 180, { stands: 'wall', width: 2.2, height: 2.6 }),
    thing('lane-1', 0, 0, 0, {}, [[-6.2, -3.2], [5.7, -3.2], [5.7, 2.6]]),
    // Blocks to the mill.
    ...line(spot(-2.6, 2.1), ['infeed-1', { ...LOW, what: 'blank', every: 10 }], ['belt-1', { ...LOW, length: 2.8 }]),
    thing('mill-1', 0.9, 3.65, -90, { cycle: 15 }),
    // Bars to the lathe.
    ...line(spot(-3.5, -2.1, 90), ['belt-2', { ...LOW, length: 1.1 }]),
    thing('lathe-1', -5.5, 0.4),
    thing('operator-2', -4.3, 0.4, 180, { at: 'lathe-1', from: 'belt-2', to: 'belt-3', look: 3 }),
    ...line(spot(-3.5, 0.2, 90), ['belt-3', { ...LOW, length: 0.6 }], ['curve-1', BEND], ['belt-4', { ...LOW, length: 2.9 }], ['belt-5', { ...LOW, length: 2.4 }],
      ['inspection-1', LOW], ['curve-2', BEND], ['belt-6', { ...LOW, length: 1 }], ['outfeed-1', LOW]),
    // Bars come in near the gate and are carried over.
    ...line(spot(-0.9, -2, 180), ['infeed-2', { ...LOW, what: 'bar', every: 30 }], ['belt-7', { ...LOW, length: 0.7 }]),
    thing('carrier-1', -2.4, -2.8, 0, { from: 'belt-7', to: 'belt-2', look: 5 }),
    thing('passer-1', 0, 0, 0, { look: 7 }, [[-4.8, -3.2], [5.7, -3.2], [5.7, 2.2]]),
    thing('rack-1', 4.75, 3.85, -90, { bays: 1, wide: 2.7, gap: 1.2 }),
    thing('bench-1', -1.9, -0.55, 90, { vice: true, lamp: true, length: 1.4 }),
    thing('area-1', 0.9, 0.72, 0, { length: 1.5, width: 1, color: 'blue' }),
  ],
  robots: [arm('armor-ur10e', 'parallel', spot(0.95, 2.1, 62), JOB)],
  seconds: [arm('armor-kawasaki-rs013n', 'parallel', spot(0.95, 2.1, 62), JOB)],
  places: [spot(0.9, 0.86), spot(3.83, -0.15, 90), spot(-0.6, 0.86), spot(1.6, -1.4)],
};
