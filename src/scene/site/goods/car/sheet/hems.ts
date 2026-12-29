/** How the edges of the car's panels are bent. */
import { FLANGE, GAP, ROUND, SHEET } from '../../../../../core/site/car/joints/flanges';
import type { Bend, Hem } from './rim';

const round: Bend = { over: ROUND, down: ROUND, shade: 0.75 };
const hem = (...bends: Bend[]): Hem => ({ back: GAP + ROUND, bends: [round, ...bends] });
const { door, arch, rail, ditch, glass } = FLANGE;
/** Down to a flange, and on it as far as it goes past the line. */
const flange = ({ deep, end }: { deep: number; end: number }, dark = 0.4): Bend[] => [{ down: deep - ROUND, shade: dark }, { over: GAP + end, shade: 0.6 }];

/** Folded in, as on every panel's outer edge; and as deep as a door with its inner sheet. */
export const FOLD = 0.015, DEEP = 0.024;
export const folded = hem({ down: FOLD - ROUND, shade: 0.3 });
export const deeply = hem({ down: DEEP - ROUND, shade: 0.3 });
/** Only down to a flange of another sheet, at the roof's corners. */
export const dropped = hem({ down: ditch.deep - ROUND, shade: 0.5 });
/** Down into the pocket of a lamp, to its floor. */
export const POCKET = 0.06;
export const pocketed = hem({ down: POCKET - ROUND, shade: 0.4 });
/** Round the doors: ledge and flange, and behind them back to where the hollow of a pillar is shut. */
export const stepped = hem(...flange(door), { down: SHEET, shade: 0.6 }, { over: door.ledge - door.end, shade: 0.6 }, { down: 0.034, shade: 0.45 }, { over: -0.05, shade: 0.5 });
export const ledged = hem(...flange(rail));
/** Round the glass that is glued in, and round the windows of the doors. */
export const glued = hem(...flange(glass, 0.5), { down: DEEP - glass.deep, shade: 0.4 });
export const sealed = hem({ down: 0.008, shade: 0.5 }, { over: 0.012, shade: 0.6 }, { down: 0.013, shade: 0.4 });
export const lipped = hem({ down: arch.deep - ROUND, shade: 0.35 }, { over: GAP + arch.end, shade: 0.3 });
/** Where what is black begins: into a deep shadow. */
export const recessed = hem({ down: 0.03, shade: 0.2 });
/** Beside the roof; the sheet of the side lies under that of the roof. */
export const channelled = (under: boolean): Hem => ({
  back: ditch.half,
  bends: [{ over: 0.002, down: ROUND, shade: 0.7 }, { down: ditch.deep - ROUND + (under ? SHEET : 0), shade: 0.4 }, { over: 2 * ditch.half - 0.003, shade: 0.55 }],
});
