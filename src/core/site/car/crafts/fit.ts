/** Panels are put on a body one by one, each once what it is fixed to is there. */
import type { Vec3 } from '../../../math/linear/vec';
import { type Good, becomes } from '../../goods';
import { PANELS, type Panel, type PanelId } from '../panels';
import { colourOf } from '../steps';
import type { Craft } from './craft';

/** All panels in one order, for their places in lists. */
export const PIECES = Object.keys(PANELS) as PanelId[];

/** To take one, bring it over and hold it until it is fixed; and for glass, to lead it past a nozzle first (s). */
const TAKES = 17, GLUES: Partial<Record<PanelId, number>> = { windscreen: 25, 'window-rear': 21 };

/** What has to be there first. */
function needs(what: PanelId): readonly string[] {
  if (what === 'floor') return [];
  if (what.startsWith('side')) return ['floor'];
  if (what === 'roof') return ['side-left', 'side-right'];
  return what.startsWith('windows') ? ['welded', `door-front-${what.slice(8)}`, `door-rear-${what.slice(8)}`] : ['welded'];
}

/** Bare sheet doesn't go on any more once the body has its coats. */
const isLate = ({ done }: Good, what: PanelId): boolean => !!(PANELS[what] as Panel).steel && (done.includes('primed') || !!colourOf(done));

export const FIT: Craft = {
  does: 'fit',
  at: PIECES.map((what): Vec3 => PANELS[what].hold.p),
  seam: (i) => PIECES[i],
  wants: (car, i) => !car.done.includes(PIECES[i]) && needs(PIECES[i]).every((word) => car.done.includes(word)) && !isLate(car, PIECES[i]),
  did(car, i) {
    if (!car.done.includes(PIECES[i])) becomes(car, [...car.done, PIECES[i]]);
  },
  lacks: ({ done }) => (!done.includes('welded') ? 'Cars aren’t welded yet' : colourOf(done) ? 'Cars are painted already' : done.includes('primed') ? 'Cars are primed already' : 'Cars have their panels already'),
  time: (i) => TAKES + (GLUES[PIECES[i]] ?? 0),
};
