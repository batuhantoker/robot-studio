/** Ends of conveyors that all but meet, and those that run against each other. */
import { type End, allFree } from '../edit/landing/ends';
import { joined } from '../edit/lines/joined';
import { reaching } from '../edit/moves/grow';
import { heldOf, joinedBy } from '../edit/moves/together';
import { turned as turnedBy } from '../edit/moves/turn';
import type { Robots } from '../edit/place';
import { atEnds, endsOf } from '../edit/snap/ends';
import { withWalls } from '../edit/walls/held';
import { into, turned } from '../frames';
import { JOIN, type Layout, layout as laidOut } from '../layout';
import type { Site } from '../types';
import { type Problem, length, pair } from './problem';

/** So near (m) and so little off their direction (rad) two ends were meant to meet; and how near two are that face each other. */
const NEAR = 0.3, ASKEW = (20 * Math.PI) / 180, FACING = 0.1;
/** From here on two ends are at different places, and what runs so far into another is in its way (m). */
const APART = 0.005, INTO = 0.02;

const far = (a: End, b: End): number => Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y);
const askew = (a: End, b: End, round = 0): number => Math.abs(turned(a.at.yaw - b.at.yaw - round));

/** Everything in these, moved as one so that the nearest of its ends meets another. */
function brought(layout: Layout, ids: Iterable<string>, robots: Robots): Site {
  const held = heldOf(layout, withWalls(layout, [...ids]), robots), own = new Set(held.map((h) => h.id)), ends = endsOf(layout, own);
  const joint = atEnds(layout, own, ends, (p) => p, { gap: NEAR, turn: ASKEW, step: Infinity, round: false });
  return joint ? joinedBy(layout, held, ends, joint).site : layout.site;
}

/** The lines two ends belong to, the shorter first. */
const linesOf = (layout: Layout, a: End, b: End): string[][] => [a, b].map((e) => [...joined(layout, [e.id])]).sort((p, q) => p.length - q.length);

function gap(layout: Layout, robots: Robots, a: End, b: End): Problem {
  const { x, y } = into(a.at, b.at), up = b.at.z - a.at.z, plan = Math.hypot(x, y), [one, other] = [{ id: a.id }, { id: b.id }], id = pair('ends', a.id, b.id);
  const longer = [[a, b], [b, a]].map(([own, to]) => () => reaching(layout.site, layout.items.get(own.id)!, own.port!, to.at));
  const tries = [...longer, ...linesOf(layout, a, b).map((l) => () => brought(layout, l, robots))];
  if (plan <= APART && Math.abs(up) > JOIN.step) {
    return { id, level: 'care', words: up > 0 ? [one, ` is ${length(up)} lower than `, other, '.'] : [other, ` is ${length(-up)} lower than `, one, '.'], label: 'Match heights', tries };
  }
  const how = plan <= APART ? ' meets ' : Math.abs(y) > Math.abs(x) ? ` ends ${length(plan)} beside ` : x > 0 ? ` ends ${length(plan)} before ` : ` reaches ${length(plan)} into `;
  return { id, level: x < -INTO ? 'wrong' : 'care', words: [one, how, other, plan <= APART ? ' at an angle.' : '.'], label: 'Join them', tries };
}

/** One of two that face each other, or its whole line, turned round to go on from the other. */
function round(layout: Layout, robots: Robots, a: End, b: End): (() => Site)[] {
  return [[a.id], [b.id], ...linesOf(layout, a, b)].map((ids) => () => {
    const site = turnedBy(layout, ids, Math.PI), next = laidOut(site);
    return next.next.size > layout.next.size ? site : brought(next, ids, robots);
  });
}

export function ends(layout: Layout, robots: Robots): Problem[] {
  const outs = allFree(layout, 'out'), ins = allFree(layout, 'in'), found: Problem[] = [];
  const near = (a: End, all: readonly End[]) => all.filter((b) => b.id !== a.id && a.line === b.line && far(a, b) <= NEAR && askew(a, b) <= ASKEW && Math.abs(a.at.z - b.at.z) <= NEAR).sort((p, q) => far(a, p) - far(a, q))[0];
  for (const a of outs) {
    const b = near(a, ins);
    if (b) found.push(gap(layout, robots, a, b));
  }
  const facing = (all: readonly End[]) => all.flatMap((a, i) => all.slice(i + 1).filter((b) => b.id !== a.id && a.line === b.line && far(a, b) <= FACING && askew(a, b, Math.PI) <= ASKEW && Math.abs(a.at.z - b.at.z) <= NEAR).map((b) => [a, b] as const));
  for (const [a, b] of facing(outs)) found.push({ id: pair('against', a.id, b.id), level: 'care', words: [{ id: a.id }, ' runs against ', { id: b.id }, '.'], label: 'Turn it round', tries: round(layout, robots, a, b) });
  for (const [a, b] of facing(ins)) found.push({ id: pair('against', a.id, b.id), level: 'care', words: [{ id: a.id }, ' and ', { id: b.id }, ' lead away from each other.'], label: 'Turn it round', tries: round(layout, robots, a, b) });
  return found;
}
