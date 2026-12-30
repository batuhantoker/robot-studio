/** Battery packs take shape from place to place: robots lay the modules into their trays, and put on a cover once that has its glue. */
import { type Ready, arm, line, named, spot, thing } from './lay';

/** The middle of each place on the line, which goes along x. */
const FRONT = -9.4, REAR = -4.4, COVER = 1.1, product = 'battery';

/** One that puts on what a conveyor brings; `out` is how far it stands from the middle of the line. */
const fits = (place: number, from: number, x: number, out: number, stand: number) =>
  arm('armor-abb-irb6640', 'panel_gripper', spot(x, out, out > 0 ? -90 : 90), { from: `hangers-${from}`, on: `station-${place}`, stand });
const crew = [fits(1, 1, FRONT, 2.2, 0.4), fits(1, 2, FRONT, -2.2, 0.4), fits(2, 3, REAR, 2.2, 0.4), fits(2, 4, REAR, -2.2, 0.4), fits(3, 5, COVER + 1.8, 2.2, 0.6)];

const NAMES = {
  'station-1': 'Front modules', 'station-2': 'Rear modules', 'station-3': 'Cover', 'tunnel-1': 'Leak test',
  'hangers-1': 'Front left modules', 'hangers-2': 'Front right modules', 'hangers-3': 'Rear left modules', 'hangers-4': 'Rear right modules', 'hangers-5': 'Covers',
};

export const batteries: Ready = {
  id: 'batteries',
  name: 'Battery plant',
  items: named(NAMES, [
    thing('hall-1', 0, 0, 0, { type: 'warehouse', length: 40, width: 25, height: 7, floor: 'grey' }),
    ...line(spot(-11.9, 0), ['linestart-1', { product, what: 'tray' }], ['station-1', { product, length: 5 }], ['station-2', { product, length: 5, first: 'module-4' }], ['station-3', { product, length: 6, first: 'module-8' }],
      ['tunnel-1', { product, type: 'light', first: 'cover', time: 20 }], ['lineend-1', { product }]),
    thing('hangers-1', FRONT - 2.2, 4, -90, { product, brings: 'front-left-modules' }),
    thing('hangers-2', FRONT + 2.2, -4, 90, { product, brings: 'front-right-modules' }),
    thing('hangers-3', REAR - 2.2, 4, -90, { product, brings: 'rear-left-modules' }),
    thing('hangers-4', REAR + 2.2, -4, 90, { product, brings: 'rear-right-modules' }),
    thing('hangers-5', COVER - 0.4, 4, -90, { product, brings: 'cover', length: 4.2 }),
    thing('gluer-1', COVER + 3.4, 4.1, -120, { height: 1.6 }),
    ...[1, -1].map((side, i) => thing(`fence-${i + 1}`, 0, 0, 0, { door: 'none' }, [[-14, side * 1.5], [-14, side * 6.6], [10.9, side * 6.6], [10.9, side * 1.5]])),
    ...[1, -1].map((side, i) => thing(`lane-${i + 1}`, 0, 0, 0, { width: 1.2 }, [[-19, side * 11.6], [19, side * 11.6]])),
    thing('gate-1', -20, -8.4, 180, { stands: 'wall', width: 3.6, height: 3.6 }),
    thing('passer-1', -14, -11.6, 0, { look: 6, walks: 'about' }),
    thing('passer-2', 13, -6, 90, { look: 2, walks: 'about' }),
    thing('passer-3', 4, 11.6, 180, { look: 4, walks: 'about' }),
  ]),
  robots: crew,
  places: [spot(13, -4, 90), spot(13, 4, -90), spot(8, -8.4, 90), spot(8, 8.4, -90)],
  seen: { turn: -22, lift: 35, room: 1.6 },
};
