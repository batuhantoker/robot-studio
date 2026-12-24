/** Whether the robot tips over with its arm stretched out level: standing still, and on wheels in a hard stop or turn. */
import type { P2 } from '../../math/planar/hull';
import { care, gauge, stop } from './answer';
import { type Mass, type Stand, holds, margin, standing } from './balance';
import type { Checked, Finding, Loadout, Side, Tip } from './types';
import { kg, list } from './words';

/** A direction's part along or across that is smaller than this isn't worth a word: a sixteenth of a turn. */
const SLIGHT = Math.sin(Math.PI / 8);

function massesOf({ base: { deck, rating }, arm: { foot, rating: own }, at, tool }: Loadout, load: number): Mass[] {
  const place: P2 = [at.x, at.y], level = deck.height + foot.shoulder, [x, y] = foot.cast, c = Math.cos(at.yaw), s = Math.sin(at.yaw);
  return [
    { kg: rating?.mass ?? 0, at: [deck.com[0], deck.com[1]], out: 0, up: deck.height + deck.com[2] },
    { kg: own?.mass ?? 0, at: [at.x + c * x - s * y, at.y + s * x + c * y], out: foot.lean - x, up: level },
    // Nobody says where the control box rides: taken as lying in the middle of the deck.
    { kg: own?.box ?? 0, at: deck.middle ?? [0, 0], out: 0, up: deck.height },
    { kg: tool.kg + load, at: place, out: foot.reach + tool.length, up: level },
  ];
}

const sideOf = ([x, y]: P2): Side => (Math.abs(x) >= Math.abs(y) ? (x > 0 ? 'ahead' : 'behind') : y > 0 ? 'left' : 'right');

/** " ahead", " ahead or to either side", " behind and to the left": where the arm points when it tips, by the edges that give way. Nothing when all of them do. */
function pointing(over: P2[], edges: number): string {
  if (over.length === edges) return '';
  const ways = new Map<string, Set<string>>();
  for (const [x, y] of over) {
    const along = x > SLIGHT ? 'ahead' : x < -SLIGHT ? 'behind' : '';
    const across = ways.get(along) ?? new Set();
    if (Math.abs(y) > SLIGHT) across.add(y > 0 ? 'to the left' : 'to the right');
    ways.set(along, across);
  }
  const phrases = [...ways].map(([along, across]) => list([...(along ? [along] : []), ...(across.size > 1 ? ['to either side'] : across)]));
  return ` ${list(phrases, 'or')}`;
}

function findingOf(load: number, empty: Stand[], full: Stand[], legs = false): Finding | null {
  for (const jolted of legs ? [false] : [false, true]) {
    for (const stands of load ? [empty, full] : [empty]) {
      const over = stands.filter((s) => margin(s, jolted) < 0).sort((a, b) => margin(a) - margin(b));
      if (!over.length) continue;
      const laden = stands === full, anyway = load && !laden ? ' even without a load' : '';
      const pose = `Stretched out${pointing(over.map((s) => s.normal), stands.length)}${laden ? ` with ${kg(load)}` : ''}`;
      if (jolted) return care('base', 'Tips in a hard stop', `${pose} it stands, but a hard stop or turn tips it over${anyway}.`);
      const most = laden ? holds(empty, full, load) : 0;
      return stop('base', 'Tips over', `${pose}, it tips over${anyway}.${most ? ` With ${kg(most)} it stands.` : ''}`);
    }
  }
  return null;
}

/** Judged with the load and without it: the robot has to stand both ways. */
export function tipping(l: Loadout): Checked<Tip> {
  const mass = l.base.rating?.mass ?? null, armMass = l.arm.rating?.mass ?? null;
  if (mass === null || armMass === null) {
    const text = `What the ${l.names.base} weighs isn't known, so nobody can say whether it tips over.`;
    // An arm of unknown weight is already spoken of where the base's load is checked.
    const finding = armMass === null ? null : care('base', 'Weight unknown', text);
    return { figure: { ...gauge(null, null, 'care'), margin: null, side: null, jolted: null }, finding };
  }
  const { stance, legs } = l.base.deck, empty = standing(stance, massesOf(l, 0)), full = standing(stance, massesOf(l, l.load));
  const all = [...full, ...empty], worst = all.reduce((a, b) => (margin(b) < margin(a) ? b : a));
  const finding = findingOf(l.load, empty, full, legs), jolted = legs ? null : Math.min(...all.map((s) => margin(s, true)));
  return { figure: { ...gauge(worst.out, worst.room, finding?.level), margin: margin(worst), side: sideOf(worst.normal), jolted }, finding };
}
