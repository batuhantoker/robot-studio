/** The nets of the lamps, which fill what the panels round them leave open. */
import { type Stretch, piece, stretch } from '../../../../../core/site/car/body/path';
import { CORNERS, LINES } from '../../../../../core/site/car/lines/side';
import { type Net, back, cut, net } from '../sheet/net';

const L = LINES;

/** The front lamp from the bonnet's front edge round the corner on to the wing; across from its upper edge down. */
export function lampFront(across: number | readonly number[]): Net {
  const outer: Stretch = (t) => (t < 0.5 ? L.lid(0.55 + 0.9 * t) : L.cheek(2 * t - 1));
  return net({ from: [...back([cut(L.lash, 8)]), ...back([cut(L.brow, 8)])], to: [cut(piece(L.lid, 0, 0.55), 8), cut(outer, 8)], start: [cut(stretch(CORNERS.eye, CORNERS.under), across)] });
}

/** The rear lamp from the tailgate to its tip on the rear wing. */
export function lampRear(across: number | readonly number[]): Net {
  const jaw: Stretch = (t) => (t < 0.5 ? L.floor(0.35 - 0.7 * t) : L.jaw(2 - 2 * t));
  return net({ from: [cut(L.crown, 14)], to: [cut(piece(L.floor, 1, 0.35), 6), cut(jaw, 8)], start: [cut(L.inner, across)] });
}
