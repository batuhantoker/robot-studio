/** Cars take shape from place to place: robots weld their bodies, put on the doors, hoods and tailgates, and paint them. */
import { type Ready, arm, line, named, spot, thing } from './lay';

/** Where cars are welded, get their doors and are painted: the middle of each place on the line, which goes along x. */
const WELDS = -16, DOORS = -10, PAINTS = 3;

const welder = (side: 1 | -1) => arm('armor-fanuc-r2000ic-165f', 'weld_gun', spot(WELDS, side * 2.5, -side * 90), { on: 'carline-1', stand: 0.6 });
const fits = [
  arm('armor-abb-irb6640', 'panel_gripper', spot(DOORS + 2, 2.2, -90), { from: 'hangers-1', on: 'carline-2', stand: 0.4 }),
  arm('armor-abb-irb6640', 'panel_gripper', spot(DOORS - 2.3, -2, 90), { from: 'hangers-2', on: 'carline-2', stand: 0.5 }),
];
const painter = (id: string, side: 1 | -1, off: number) => arm(id, 'spray_gun', spot(PAINTS - 0.2, side * off, -side * 90), { on: 'carline-3', stand: 0.9 });
const crew = (id: string, off: number) => [welder(1), welder(-1), ...fits, painter(id, 1, off), painter(id, -1, off)];

const NAMES = {
  'carline-1': 'Welding', 'carline-2': 'Doors', 'cartunnel-1': 'Primer', 'carline-3': 'Painting', 'cartunnel-2': 'Oven', 'cartunnel-3': 'Light check', 'hangers-1': 'Left panels', 'hangers-2': 'Right panels',
};

export const cars: Ready = {
  id: 'cars',
  name: 'Car plant',
  items: named(NAMES, [
    thing('hall-1', 0, 0, 0, { type: 'warehouse', length: 56, width: 25, height: 7, floor: 'grey' }),
    ...line(spot(-19, 0), ['carsin-1', { what: 'roof' }], ['carline-1', { car: 'roof' }], ['carline-2', { car: 'welded' }], ['cartunnel-1', { type: 'primer', car: 'tailgate' }],
      ['carline-3', { stops: '2', car: 'primed' }], ['cartunnel-2', { type: 'oven', car: 'painted' }], ['cartunnel-3', { type: 'light', car: 'painted', time: 30 }], ['carsout-1']),
    thing('hangers-1', DOORS - 0.2, 4, -90, { brings: 'left' }),
    thing('hangers-2', DOORS - 0.1, -3.6, 90, { brings: 'right' }),
    thing('booth-1', PAINTS, 0),
    // Nobody walks where the bodies are made. The fence ends at the boxes that cars come out of and go into.
    ...[1, -1].map((side, i) => thing(`fence-${i + 1}`, 0, 0, 0, { door: 'none' }, [[-19.8, side * 1.7], [-19.8, side * 6.6], [-5.2, side * 6.6], [-5.2, side * 1.7]])),
    ...[1, -1].map((side, i) => thing(`lane-${i + 1}`, 0, 0, 0, { width: 1.2 }, [[-27, side * 11.6], [27, side * 11.6]])),
    thing('gate-1', -28, -8.4, 180, { stands: 'wall', width: 3.6, height: 3.6 }),
    thing('passer-1', -12, -11.6, 0, { look: 7, walks: 'about' }),
    thing('passer-2', 14, -7, 90, { look: 5, walks: 'about' }),
    thing('passer-3', 6, 11.6, 180, { look: 3, walks: 'about' }),
  ]),
  robots: crew('armor-fanuc-p350ia', 2.2),
  seconds: crew('armor-fanuc-r2000ic-165f', 2.5),
  places: [spot(16, -4, 90), spot(16, 4, -90), spot(-4, -8.6, 90), spot(-4, 8.6, -90)],
  seen: { turn: -135, lift: 30 },
};
