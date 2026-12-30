/** The nets of the lamps, which fill what the panels round them leave open. */
import { add, normalize, scale, sub } from '../../../../../core/math/linear/vec';
import { type Stretch, off, piece, stretch } from '../../../../../core/site/products/car/body/path';
import { CORNERS, LINES } from '../../../../../core/site/products/car/lines/side';
import { type Net, back, cut, net } from '../sheet/net';

const L = LINES;
/** So far each goes on under the bumper it is one piece with, less towards the ends where another panel begins (m). */
export const UNDER = 0.007;
const under = (line: Stretch, ends: readonly number[], far = UNDER): Stretch => (t) => off(line, -far * Math.min(1, ...ends.map((e) => Math.abs(e - t) / 0.12)), 0)(t);

/** The front lamp from the bonnet's front edge round the corner on to the wing; across from its upper edge down. */
export function lampFront(across: number | readonly number[]): Net {
  const low = under(L.lid, [1]), aside = scale(normalize(sub(L.lid(0), L.lid(0.02))), UNDER), lid: Stretch = (t) => (t ? low(t) : add(low(0), aside));
  const outer: Stretch = (t) => (t < 0.5 ? low(0.55 + 0.9 * t) : L.cheek(2 * t - 1));
  return net({ from: [...back([cut(L.lash, 8)]), ...back([cut(L.brow, 8)])], to: [cut(piece(lid, 0, 0.55), 8), cut(outer, 8)], start: [cut(under(stretch(CORNERS.eye, CORNERS.under), [0]), across)] });
}

/** The rear lamp from the tailgate to its tip on the rear wing; the side makes its pocket from it too. */
export function lampRear(across: number | readonly number[], far = 0): Net {
  const low = under(L.floor, [0, 1], far), jaw: Stretch = (t) => (t < 0.5 ? low(0.35 - 0.7 * t) : L.jaw(2 - 2 * t));
  return net({ from: [cut(L.crown, 14)], to: [cut(piece(low, 1, 0.35), 6), cut(jaw, 8)], start: [cut(L.inner, across)] });
}
