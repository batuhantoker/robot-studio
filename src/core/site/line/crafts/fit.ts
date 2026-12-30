/** Panels are put on a body one by one, each once what it is fixed to is there. */
import type { Vec3 } from '../../../math/linear/vec';
import { type Good, becomes } from '../../goods';
import { PANELS, type Panel, type PanelId, isWheel } from '../../products/car/panels';
import { colourOf } from '../../products/car/steps';
import type { Craft } from './craft';

/** All panels in one order, for their places in lists. */
export const PIECES = Object.keys(PANELS) as PanelId[];

/** To take one, and for glass to lead it past a nozzle; then to bring it over and hold it until it is fixed, or all nuts of a wheel are tight (s). */
const TAKES = 14, GLUES: Partial<Record<PanelId, number>> = { windscreen: 25, 'window-rear': 21 }, PUTS = 8, BOLTS = 4.5;

/** What is said where the first of that isn't. */
const MISSING: Record<string, string> = { floor: 'Cars have no floor yet', side: 'Cars have no sides yet', welded: 'Cars aren’t welded yet', door: 'Cars have no doors yet' };

/** What has to be there first. */
function needs(what: PanelId): readonly string[] {
  if (what === 'floor') return [];
  if (what.startsWith('side')) return ['floor'];
  if (what === 'roof') return ['side-left', 'side-right'];
  return what.startsWith('windows') ? ['welded', `door-front-${what.slice(8)}`, `door-rear-${what.slice(8)}`] : ['welded'];
}

/** So much of the time for one it needs no car (s). */
export const ahead = (i: number): number => TAKES + (GLUES[PIECES[i]] ?? 0);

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
  lacks(car, own) {
    const { done } = car, left = own.map((i) => PIECES[i]).filter((what) => !done.includes(what)), first = left.flatMap(needs).find((word) => !done.includes(word));
    if (!left.length) return own.every((i) => isWheel(PIECES[i])) ? 'Cars have their wheels already' : 'Cars have their panels already';
    if (first && !left.every((what) => isLate(car, what))) return MISSING[first.split('-')[0]];
    return colourOf(done) ? 'Cars are painted already' : 'Cars are primed already';
  },
  time: (i) => ahead(i) + PUTS + (isWheel(PIECES[i]) ? BOLTS : 0),
};
