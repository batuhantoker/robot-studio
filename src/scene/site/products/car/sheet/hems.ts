/** How the edges of the car's panels are bent. */
import { FLANGE, GAP, ROUND, SHEET } from '../../../../../core/site/products/car/joints/flanges';
import type { Bend, Hem } from './rim';
import type { Sheet } from './sheet';

const round: Bend = { over: ROUND, down: ROUND, shade: 0.3 };
const hem = (...bends: Bend[]): Hem => ({ back: GAP + ROUND, bends: [round, ...bends] });
const { door, arch, rail, ditch, glass } = FLANGE;
/** Down to a flange, and on it as far as it goes past the line. */
const flange = ({ deep, end }: { deep: number; end: number }, dark = 0.4): Bend[] => [{ down: deep - ROUND, shade: dark }, { over: GAP + end, shade: 0.6 }];

export const FOLD = 0.015, DEEP = 0.024;
/** Folded in and back to the inner sheet, or light falls in past the edge. */
export const folded = hem({ down: FOLD - ROUND, shade: 0.3 }, { over: -0.02, down: ROUND - FOLD, shade: 0.3 });
/** Only folded in, where an inner sheet lies that deep or nobody sees behind. */
export const shallow = hem({ down: FOLD - ROUND, shade: 0.3 });
/** As deep as a door, as far back as where its inner sheet begins. */
export const deeply = hem({ over: -ROUND, down: DEEP - ROUND, shade: 0.2 });
/** Only down to a flange of another sheet and back, at the roof's corners. */
export const dropped = hem({ down: ditch.deep - ROUND, shade: 0.5 }, { over: -0.02, down: ROUND - ditch.deep, shade: 0.5 });
/** Down into the pocket of a lamp, and on to its floor. */
export const POCKET = 0.06;
export const pocketed = hem({ down: POCKET - ROUND, shade: 0.4 }, { over: 2 * GAP, shade: 0.4 });
/** Round the doors: ledge and flange, and behind them slanting back to the skin, which makes the pillar a hollow beam. Dark in the corner behind the gap, which no shadow is fine enough for. */
export const stepped = hem(...flange(door, 0.12), { down: SHEET, shade: 0.6 }, { over: door.ledge - door.end, shade: 0.6 }, { down: 0.034, shade: 0.45 }, { over: -0.06, down: -0.072, shade: 0.5 });
export const ledged = hem(...flange(rail));
/** The roof's rear edge: folded in, a black seal in the gap to the tailgate, and back up to its inner sheet. */
export const hinged = hem({ down: FOLD - ROUND, shade: 0.2 }, { over: 2 * GAP + 0.001, shade: 0.03 }, { over: -0.025, down: ROUND - FOLD, shade: 0.5 });
/** Round the glass that is glued in, back to the inner sheet at last, or one looks out through the frame from the seats: of the body, where that lies close behind the skin, and of the tailgate. */
const glazed = (last: Bend) => hem(...flange(glass, 0.5), { down: DEEP - glass.deep, shade: 0.4 }, { ...last, shade: 0.5 });
export const glued = glazed({ over: -0.055, down: -0.016 });
export const gluedDeep = glazed({ over: -(ROUND + GAP + glass.end) });
/** Round the windows of the doors. */
export const sealed = hem({ down: 0.008, shade: 0.5 }, { over: 0.012, shade: 0.6 }, { down: 0.013, shade: 0.4 }, { over: -(ROUND + 0.012), shade: 0.5 });
export const lipped = hem({ down: arch.deep - ROUND, shade: 0.35 }, { over: GAP + arch.end, shade: 0.3 });
/** A skin's edge where what is black goes on; that goes under the skin there, and back to its own inner sheet. */
export const rounded = hem();
export const tucked: Hem = { back: -0.004, bends: [round, { down: 0.012, shade: 0.2 }, { over: -0.02, down: -0.012, shade: 0.5 }] };
/** Round an intake, whose wall is black itself. */
export const framed = (black: Sheet): Hem => hem({ down: 0.002, shade: 0.35 }, { down: 0.028, shade: 0.2, on: black });
/** Beside the roof; the sheet of the side lies under that of the roof, which goes back to its inner sheet from there. */
export const channelled = (under: boolean): Hem => ({
  back: ditch.half,
  bends: [{ over: 0.002, down: ROUND, shade: 0.7 }, { down: ditch.deep - ROUND + (under ? SHEET : 0), shade: 0.4 }, { over: 2 * ditch.half - 0.003, shade: 0.55 }, ...(under ? [] : [{ over: -2 * ditch.half - 0.012, down: ROUND - ditch.deep, shade: 0.5 }])],
});
