/** The ways a tool can hold a good that stands upright, or why it can't. */
import type { Good } from '../../goods';
import type { Grip, Hold } from './types';

/** Air on both sides of a good that jaws go down round, at the least and as wide as they open for it (m). */
const PASSES = 0.0025, WIDE = 0.015;
/** So much of a good is between the jaws: enough to hold it, and not so much that they meet the vice it goes into (share, m). Their palm stays that far off it (m). */
const SHARE = 0.55, DEEP = 0.034, PALM = 0.004;
const QUARTERS = [0, 1, 3, 2].map((k) => (k * Math.PI) / 2);
/** Where there is little room above a good, two jaws take it by its end, leaning over like this (rad). */
const LEAN = 0.75;

/** How far a good reaches along a level line that is turned `turn` from its length. */
const across = ({ size: [l, w] }: Good, turn: number): number => Math.abs(l * Math.cos(turn)) + Math.abs(w * Math.sin(turn));

/** With as many cups on its top as there is room for, those on it all the way round. */
function byTop({ cups = [[0, 0, 0]], min, max }: Grip, good: Good): Hold[] {
  const [l, w, h] = good.size, all = QUARTERS.flatMap((turn) => {
    const c = Math.cos(turn), s = Math.sin(turn), at = cups.map(([x, z, r]) => ({ x: c * x - s * z, y: s * x + c * z, r }));
    const middle = { x: at.reduce((sum, p) => sum + p.x, 0) / at.length, y: at.reduce((sum, p) => sum + p.y, 0) / at.length };
    return [middle, ...at].map((o) => ({ turn, x: -o.x, y: -o.y, on: at.filter((p) => Math.abs(p.x - o.x) + p.r <= l / 2 && Math.abs(p.y - o.y) + p.r <= w / 2).length }));
  });
  const most = Math.max(...all.map((o) => o.on)), best = all.filter((o) => o.on === most && most > 0);
  // Of cups that are as good as each other the middle ones come first.
  return QUARTERS.flatMap((turn) => best.filter((o) => o.turn === turn).slice(0, 1)).map(({ turn, x, y }) => ({ at: [x, y, h], turn, lean: 0, gap: min, open: max }));
}

function byJaws({ min, max, takes = 'sides', deep = Infinity, still }: Grip, good: Good): Hold[] {
  const h = good.size[2], up = h - Math.min(SHARE * h, DEEP, deep), round = [0, 1, 2].map((k) => (k * 2 * Math.PI) / 3);
  const all = QUARTERS.flatMap((turn): Hold[] => {
    const gap = takes === 'three' ? round.reduce((sum, by) => sum + across(good, turn + by), 0) / 3 : takes === 'around' ? Math.max(across(good, turn), across(good, turn + Math.PI / 2)) : across(good, turn);
    // Beside a jaw that doesn't move, the good's middle isn't where the tool points.
    const aside = still === undefined ? 0 : -(still + gap / 2), c = Math.cos(turn), s = Math.sin(turn);
    if (gap + 2 * PASSES > max || gap < min) return [];
    // Leaning, the edge of its top is not to meet the palm.
    const end = (lean: number) => (lean ? Math.max(0, across(good, turn + Math.PI / 2) / 2 - (deep - PALM - (h - up) * Math.cos(lean)) / Math.sin(Math.abs(lean))) * Math.sign(lean) : 0);
    return (takes === 'sides' ? [0, LEAN, -LEAN] : [0]).map((lean) => ({ at: [aside * c + end(lean) * s, aside * s - end(lean) * c, up], turn, lean, gap, open: Math.min(max, gap + 2 * WIDE) }));
  });
  return all.sort((a, b) => Math.abs(a.lean) - Math.abs(b.lean));
}

/** None where it can't hold a good like this. */
export const holdsFor = (grip: Grip, good: Good, steel = false): Hold[] => (grip.onlySteel && !steel ? [] : grip.takes === 'top' ? byTop(grip, good) : byJaws(grip, good));
