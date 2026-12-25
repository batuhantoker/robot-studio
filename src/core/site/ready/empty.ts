/** Nothing but the hall, to build in. */
import { type Ready, spot, thing } from './lay';

export const empty: Ready = {
  id: 'empty',
  name: 'Empty hall',
  items: [
    thing('hall-1', 0, 0, 0, { type: 'hangar', length: 18, width: 12, height: 6 }),
    thing('gate-1', -9, 0, 180, { stands: 'wall', width: 5, height: 4, opens: 'open' }),
    thing('lane-1', 0, 0, 0, { width: 3 }, [[-8.6, 0], [-3, 0]]),
  ],
  places: [spot(0, 0), spot(0, 2), spot(0, -2), spot(2.5, 0)],
};
