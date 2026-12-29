/** Three people pack cartons; the line tapes them shut and brings them to a robot that stacks them on a pallet. */
import { type Ready, arm, line, spot, thing } from './lay';

const WAY = { width: 0.5, height: 0.7 }, SUPPLY = { width: 0.5, height: 0.75 }, TURN = { ...WAY, side: 'right', radius: 0.7 };
/** Open cartons come along the wall; packed ones leave on the other side of the benches. */
const out = line(spot(-4.2, 0.8), ['belt-2', { ...WAY, length: 5.8 }], ['sealer-1', WAY], ['curve-1', TURN], ['belt-3', { ...WAY, length: 1 }], ['curve-2', TURN], ['belt-4', { ...WAY, length: 3.1 }]);
const BENCH = { length: 1.2, panel: true }, bays = [-2.6, -0.4, 1.8];

const JOB = { from: 'belt-4', to: 'pallet-1', stand: 0.5 };

export const packing: Ready = {
  id: 'packing',
  name: 'Packing line',
  items: [
    thing('hall-1', 0, 0, 0, { type: 'warehouse', length: 13.4, width: 10.4, height: 4.5 }),
    thing('dock-1', -6.7, -2.2, 180, { stands: 'wall' }),
    thing('lane-1', 0, 0, 0, { width: 2 }, [[-6.4, -2.2], [-2.4, -2.2]]),
    ...line(spot(-4.6, 4.45), ['infeed-1', { ...SUPPLY, every: 4 }], ['rollers-1', { ...SUPPLY, length: 7 }]),
    ...out,
    ...bays.flatMap((x, i) => [thing(`bench-${i + 1}`, x, 2.6, 180, BENCH), thing(`operator-${i + 1}`, x - 0.8, 2.6, 0, { at: `bench-${i + 1}`, from: 'rollers-1', to: 'belt-2', look: [2, 4, 6][i] })]),
    // The robot's cell: open towards the gate, for the pallets.
    thing('fence-1', 0, 0, 0, { height: '2', door: 'none' }, [[-1.9, 0], [2.7, 0], [2.7, -4.4], [-1.9, -4.4]]),
    thing('curtain-1', -1.9, -2.2, 180, { width: 4.2 }),
    thing('pallet-1', -0.6, -1, 90, { load: 'none', high: 1.05 }),
    thing('truck-1', -5.5, -4.55, 180),
    thing('pallet-2', -0.6, -3.3, 90, { cartons: 2, look: 3 }),
    thing('sign-1', -2.1, 0.25, 180, { what: 'robot' }),
    thing('passer-1', 0, 0, 0, { look: 7, walks: 'back' }, [[-5.4, -2.6], [-2.9, -2.6], [-2.9, -4.8], [5.9, -4.8], [5.9, 3]]),
    thing('rack-1', 5.1, 4.35, -90, { bays: 1, wide: 2.7, gap: 1.2, look: 4 }),
  ],
  robots: [arm('armor-kuka-kr16', 'vacuum_pad', spot(-0.6, -2.15, 45), JOB)],
  seconds: [arm('armor-kawasaki-rs025n', 'vacuum_pad', spot(-0.6, -2.15, 45), JOB)],
  places: [spot(-0.05, -2.15), spot(-3.6, -0.4), spot(-4.8, 2.4, 90), spot(4.6, 2.5, -90)],
};
