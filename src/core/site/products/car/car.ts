/** A small car with four doors. Its shape is one smooth surface, of which every panel is a piece. */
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
  feet: [0.95, -0.95], box: BOX, outside, through: (_, from, way) => through(from, way), fills,
  spots: weldSpots, strokes, bead: (part) => (isPane(part) ? glueLines()[part] : []),
};
