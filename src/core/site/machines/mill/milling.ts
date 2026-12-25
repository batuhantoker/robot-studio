/** What the mill makes of a block: a machined top, a round-cornered outline above a ledge, a pocket with a bore in it, and four holes. */
import type { Vec3 } from '../../../math/linear/vec';
import { type Line, during } from '../cnc/program';

/** The finished part (m), from the middle of the block's underside: half lengths along the block and across it, corners, heights. */
export const PART = {
  ledge: 0.03,
  top: 0.058,
  outline: { l: 0.057, w: 0.0225, r: 0.01 },
  pocket: { l: 0.033, w: 0.0145, r: 0.007, floor: 0.04 },
  bore: 0.01,
  hole: { l: 0.046, w: 0.0135, r: 0.004 },
} as const;

/** Face mill, end mill and drill: radius, and how far the tip is below the spindle's nose (m). */
export const TOOLS = [{ r: 0.025, long: 0.1 }, { r: 0.006, long: 0.12 }, { r: 0.004, long: 0.135 }] as const;

/** How far the head lifts off a tool that it leaves in the wheel (m). */
export const LIFT = 0.11;

/** A change of tools at `t` of its time: how far the wheel has come to the spindle, the head has lifted, and the wheel has turned on. */
export const swap = (t: number) => ({
  near: during(t, 0, 0.2) - during(t, 0.8, 1),
  up: during(t, 0.24, 0.4) - during(t, 0.6, 0.76),
  turn: during(t, 0.4, 0.6),
});

/** What the machine leaves for it: how far the part comes towards the door, and the nose at its highest, above the part's underside (m). */
export interface Room {
  load: number;
  home: number;
}

const ROUGH = 0.06, CLEAR = ROUGH + 0.012;

/** Once round a rectangle with round corners, clockwise from the middle of the side towards the door. */
function round(l: number, w: number, r: number, steps = 6): [number, number][] {
  const out: [number, number][] = [[w, 0]];
  for (const [i, j, from] of [[1, -1, 0], [-1, -1, 1], [-1, 1, 2], [1, 1, 3]]) {
    for (let k = 0; k <= steps; k++) {
      const a = -(from + k / steps) * (Math.PI / 2);
      out.push([i * (w - r) + r * Math.cos(a), j * (l - r) + r * Math.sin(a)]);
    }
  }
  return [...out, [w, 0]];
}

/** Points are the tip's: towards the door, along the block, and up from its underside. Lines end where the nose is then. */
export function milling({ load, home }: Room): Line[] {
  const lines: Line[] = [], [mill, end] = TOOLS, { ledge, top, outline, pocket, bore, hole } = PART;
  let tool = 0, here: Vec3 = [-load, 0, home];
  const go = (how: Line['how'], to: Vec3, feed?: number) => (lines.push({ to, how, tool, ...(feed && { feed }) }), (here = to));
  const nose = (z: number) => z + TOOLS[tool].long;
  const cut = (x: number, y: number, z: number, feed?: number) => go('cut', [x, y, nose(z)], feed);
  const raise = (z: number) => go('over', [here[0], here[1], z]);
  const over = (x: number, y: number) => (raise(nose(CLEAR)), go('over', [x, y, nose(CLEAR)]));
  const change = (next: number, x = here[0], y = here[1]) => {
    raise(home - LIFT);
    tool = next;
    go('change', [x, y, home - LIFT]);
  };

  const side = 0.01, beside = ROUGH + mill.r + 0.006;
  go('over', [-side, -beside, home]);
  raise(nose(top));
  cut(-side, beside, top, 1.6);
  cut(side, beside, top, 3);
  cut(side, -beside, top, 1.6);

  change(1);
  const { l, w, r } = outline;
  over(w + end.r + 0.014, 0.02);
  raise(nose(ledge));
  for (const [x, y] of round(l + end.r, w + end.r, r + end.r)) cut(x, y, ledge);
  cut(w + end.r + 0.014, -0.02, ledge);
  const [pl, pw] = [pocket.l - end.r, pocket.w - end.r];
  over(0, -pl / 2);
  raise(nose(top + 0.002));
  for (const [from, to] of [[top, (top + pocket.floor) / 2], [(top + pocket.floor) / 2, pocket.floor]]) {
    cut(0, pl / 2, (from + to) / 2, 0.8);
    cut(0, -pl / 2, to, 0.8);
    for (const [x, y] of round(pl - 0.007, pw - 0.007, 0.001, 1)) cut(x, y, to);
    for (const [x, y] of round(pl, pw, pocket.r - end.r, 1)) cut(x, y, to);
    cut(0, -pl / 2, to);
  }
  const turn = bore - end.r, turns = 48;
  for (let k = 0; k <= turns; k++) {
    const a = (k / 12) * 2 * Math.PI;
    cut(turn * Math.cos(a), turn * Math.sin(a), Math.max(ledge, pocket.floor - (k / 36) * (pocket.floor - ledge)), 0.5);
  }

  change(2);
  for (const [i, j] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
    over(i * hole.w, j * hole.l);
    raise(nose(top + 0.002));
    cut(i * hole.w, j * hole.l, ledge, 0.35);
  }
  // The part is on its way to the door while the first tool comes back.
  change(0, -load, 0);
  raise(home);
  return lines;
}
