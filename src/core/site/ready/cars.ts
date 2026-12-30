/** Cars take shape from place to place: robots weld their bodies, put on the doors, hoods and tailgates, paint them, glue their glass in and bolt their wheels on. */
import { type Ready, arm, line, named, spot, thing } from './lay';

/** The middle of each place on the line, which goes along x. */
const WELDS = -22, DOORS = -16, PAINTS = -3, GLASS = 10, WHEELS = 16;

const welder = (side: 1 | -1) => arm('armor-fanuc-r2000ic-165f', 'weld_gun', spot(WELDS, side * 2.5, -side * 90), { on: 'station-1', stand: 0.6 });
/** One that puts on what a conveyor brings; `out` is how far it stands from the middle of the line. */
const fits = (place: number, from: number, tool: string, x: number, out: number, more = {}) =>
  arm('armor-abb-irb6640', tool, spot(x, out, out > 0 ? -90 : 90), { from: `hangers-${from}`, on: `station-${place}`, ...more });
const fitters = [
  fits(2, 1, 'panel_gripper', DOORS + 2, 2.2, { stand: 0.4 }), fits(2, 2, 'panel_gripper', DOORS - 2.3, -2, { stand: 0.5 }),
  fits(4, 3, 'panel_gripper', GLASS + 2.1, 2.2, { stand: 0.7 }), fits(4, 4, 'panel_gripper', GLASS - 2.4, -2.1, { stand: 0.5 }),
  fits(5, 5, 'wheel_gripper', WHEELS - 0.05, 2.4), fits(5, 6, 'wheel_gripper', WHEELS - 0.05, -2.4),
];
const painter = (id: string, side: 1 | -1, off: number) => arm(id, 'spray_gun', spot(PAINTS - 0.2, side * off, -side * 90), { on: 'station-3', stand: 0.9 });
const crew = (id: string, off: number) => [welder(1), welder(-1), ...fitters, painter(id, 1, off), painter(id, -1, off)];

const NAMES = {
  'station-1': 'Welding', 'station-2': 'Doors', 'tunnel-1': 'Primer', 'station-3': 'Painting', 'tunnel-2': 'Oven', 'station-4': 'Glass', 'station-5': 'Wheels', 'tunnel-3': 'Light check',
  'hangers-1': 'Left panels', 'hangers-2': 'Right panels', 'hangers-3': 'Front glass', 'hangers-4': 'Rear glass', 'hangers-5': 'Left wheels', 'hangers-6': 'Right wheels',
};

export const cars: Ready = {
  id: 'cars',
  name: 'Car plant',
  items: named(NAMES, [
    // There is room behind the line for places that get longer with larger cars.
    thing('hall-1', 2, 0, 0, { type: 'warehouse', length: 72, width: 25, height: 7, floor: 'grey' }),
    // No car stands at the glass: that many on the line would leave it faster than new ones are painted.
    ...line(spot(-25, 0), ['linestart-1', { what: 'roof' }], ['station-1', { first: 'roof' }], ['station-2', { first: 'welded' }], ['tunnel-1', { type: 'primer', first: 'tailgate' }],
      ['station-3', { stops: '2', first: 'primed' }], ['tunnel-2', { type: 'oven', first: 'painted' }], ['station-4'], ['station-5', { first: 'bumper-rear' }],
      ['tunnel-3', { type: 'light', first: 'wheel-rear-right', time: 30 }], ['lineend-1']),
    thing('hangers-1', DOORS - 0.2, 4, -90, { brings: 'left' }),
    thing('hangers-2', DOORS - 0.1, -3.6, 90, { brings: 'right' }),
    thing('hangers-3', GLASS - 0.1, 4, -90, { brings: 'front', length: 4.2 }),
    thing('hangers-4', GLASS - 0.2, -3.7, 90, { brings: 'rear', length: 4.2 }),
    thing('hangers-5', WHEELS + 2.15, 4.2, -90, { brings: 'wheels-left' }),
    thing('hangers-6', WHEELS - 2.25, -4.2, 90, { brings: 'wheels-right' }),
    thing('gluer-1', GLASS + 3.2, 4.1, -120, { height: 1.6 }),
    thing('gluer-2', GLASS - 3.5, -4, 60, { height: 1.6 }),
    thing('booth-1', PAINTS, 0),
    // Nobody walks where robots move. The fences end at the boxes that cars come out of and go into.
    ...[[-25.8, -11.2], [4.6, 25.8]].flatMap(([from, to], i) => [1, -1].map((side, k) =>
      thing(`fence-${2 * i + k + 1}`, 0, 0, 0, { door: 'none' }, [[from, side * 1.7], [from, side * 6.6], [to, side * 6.6], [to, side * 1.7]]))),
    ...[1, -1].map((side, i) => thing(`lane-${i + 1}`, 0, 0, 0, { width: 1.2 }, [[-33, side * 11.6], [37, side * 11.6]])),
    thing('gate-1', -34, -8.4, 180, { stands: 'wall', width: 3.6, height: 3.6 }),
    thing('passer-1', -18, -11.6, 0, { look: 7, walks: 'about' }),
    thing('passer-2', 22, -7, 90, { look: 5, walks: 'about' }),
    thing('passer-3', 6, 11.6, 180, { look: 3, walks: 'about' }),
  ]),
  robots: crew('armor-fanuc-p350ia', 2.2),
  seconds: crew('armor-fanuc-r2000ic-165f', 2.5),
  places: [spot(22, -4, 90), spot(22, 4, -90), spot(-10, -8.6, 90), spot(-10, 8.6, -90)],
  seen: { turn: -22, lift: 35, room: 1.4 },
};
