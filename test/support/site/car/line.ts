/** A line with one place for cars, and robots beside it with all that they need. */
import type { Site } from '@/core/site/types';
import { chain, item, site } from '../made';

type Set = Readonly<Record<string, string | number | boolean>>;

/** A robot beside the line, turned to it: where it stands from the middle of the place, and from its foot on and outwards the conveyor that brings it panels, and a nozzle that points back at it. */
export interface Foot {
  entry: string;
  at: readonly [number, number];
  set: Set;
  brings?: { what: string; at: readonly [number, number] };
  glue?: readonly [number, number];
}

/** One on either side. */
export const both = (entry: string, [x, y]: readonly [number, number], set: Set): Foot[] => [y, -y].map((side) => ({ entry, at: [x, side], set }));

/** A line with one place for cars that come like that. */
export function line(what: string, place: Set, feet: readonly Foot[]): Site & { x: number } {
  const items = chain({ x: -12, y: 0, yaw: 0 }, ['linestart-1', { what }], ['station-1', place], ['lineend-1', {}]), mid = items.find((i) => i.id === 'station-1')!.at.x;
  const yawOf = ({ at: [, y] }: Foot) => (-Math.sign(y) * Math.PI) / 2;
  const lines = feet.flatMap((f, k) => (f.brings ? [item(`hangers-${k + 1}`, mid + f.at[0] + f.brings.at[0], f.at[1] + Math.sign(f.at[1]) * f.brings.at[1], yawOf(f), { brings: f.brings.what })] : []));
  const glue = feet.flatMap((f, k) => {
    const { glue: [dx, dy] = [0, 0], at: [x, y] } = f, side = Math.sign(y);
    return f.glue ? [item(`gluer-${k + 1}`, mid + x + dx, y + side * dy, Math.atan2(-side * dy, -dx))] : [];
  });
  return { x: mid, ...site(...items, ...lines, ...glue), robots: feet.map((f, k) => ({ key: k ? `r${k + 1}` : 'main', entry: `cad:${f.entry}`, at: { x: mid + f.at[0], y: f.at[1], yaw: yawOf(f) }, set: { on: 'station-1', ...(f.brings && { from: `hangers-${k + 1}` }), ...f.set } })) };
}
