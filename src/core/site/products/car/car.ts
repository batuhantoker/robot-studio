/** A small car with four doors. Its shape is one smooth surface, of which every panel is a piece. */
import { measured } from '../off';
import type { Product } from '../product';
import { through } from './body/cast';
import { BOX, outside } from './body/surface';
import { glueLines, isPane } from './joints/glue';
import { weldSpots } from './joints/spots';
import { PANELS, fills } from './panels';
import { SETS, STATES, STEPS } from './steps';
import { strokes } from './strokes';

export const CAR: Product = {
  id: 'car', label: 'Car', one: 'car', many: 'cars',
  parts: PANELS, pieces: Object.keys(PANELS), steps: STEPS, sets: SETS, states: STATES, colours: ['blue', 'red', 'white', 'green', 'yellow', 'graphite'],
  // Between the wheels and past them, inside of them, and over their arches: they stay round.
  gives: [[[-2.6, -1.72], [-0.84, 0.72], [1.66, 2.6]], [[-0.6, 0.6]], [[0.55, 2]]],
  feet: [0.95, -0.95], box: BOX, outside, off: measured(outside, BOX), through: (_, from, way) => through(from, way), fills,
  spots: weldSpots, strokes, bead: (part) => (isPane(part) ? glueLines()[part] : []),
};
