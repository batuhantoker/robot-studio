/** A sorting center: pallets of parcels come by lorry, robots lay them on long belts to a loop sorter, and at each of its exits a robot stacks those for one place. */
import { LETTERS } from '../parcels/labels';
import type { Item, Path, Placement, Settings, Spot } from '../types';
import { type Ready, arm, into, line, port, spot, thing } from './lay';

type Robot = Omit<Placement, 'key'>;

const SORTER = thing('sorter-1', 0, 0, 0, { exits: 4, apart: 3, ways: 'two' }), WAY = { width: 0.6, height: 0.85, speed: 0.4 };
/** Of the hall, to both sides of its middle (m). */
const END = 20.4, SIDE = 12.4;
/** How far robots stand from the belt and the pallets they empty, from the end of their lane, and from the pallet they stack; and fences from the middle of pallets (m). */
const FEED = 1.1, PAST = 0.9, STACK = 1.2, FENCE = 1.35;
/** Where robots take parcels off pallets: along the belt, and on which side of it. */
const FEEDS = [[-16.4, -1], [-12.2, -1], [-14.4, 1]] as const;
/** In how many layers they come there, and to somebody who helps by hand, and how much is left of the first ones (%); and how high they are stacked for each place (m). Every robot is at work when it opens then; were they all alike, all trucks would be called at once. */
const LAYERS = [[7, 6, 5], [6, 7, 5]], HELPS = [2, 3], LEFT = [[100, 15, 70], [40, 80, 100]], HELPED = [65, 80], HIGH = [[1.5, 1.1, 1.3, 0.8], [1.2, 1.4, 0.9, 1.25]];

/** Both halves are alike, the second one turned round the middle of the hall. */
function half(n: 0 | 1): { items: Item[]; robots: Robot[] } {
  const s = n ? -1 : 1, at = (x: number, y: number, deg = 0): Spot => spot(s * x, s * y, deg + 180 * n);
  const put = (kind: string, i: number, of: number, x: number, y: number, deg = 0, set: Settings = {}, path?: Path): Item => ({ ...thing(`${kind}-${n * of + i + 1}`, 0, 0, 0, set, path), at: at(x, y, deg) });
  const lettered = (items: Item[], as: string) => items.map((item, i) => ({ ...item, name: `${as} ${LETTERS[n * 4 + i]}` }));
  // Of the long belt, and of those that lay parcels on it.
  const enter = port([SORTER], 'sorter-1', n ? 'in2' : 'in'), belt = `belt-${n + 1}`, along = s * enter.y;
  const feeds = FEEDS.map(([x, by], i) => put('pallet', i, 3, x + by * FEED, along + by * FEED, 0, { load: 'parcel', parcels: LAYERS[n][i], filled: LEFT[n][i], look: 3 * n + i + 1 }));
  const byHand = put('pallet', 14, 1, -9, along - 2.9, 0, { load: 'parcel', parcels: HELPS[n], filled: HELPED[n], look: 7 + n });
  // Of the lanes, and of those that stack what comes along them.
  const exits = [0, 1, 2, 3].map((i) => port([SORTER], 'sorter-1', `${n ? 'b' : 'a'}${i + 1}`)), xs = exits.map((e) => s * e.x), y = s * exits[0].y - 3.2 - PAST;
  const lanes = exits.flatMap((e, i) => line(e, [`rollers-${n * 4 + i + 1}`, { ...WAY, length: 3.2, hold: true }])), pallets = xs.map((x, i) => put('pallet', 6 + i, 4, x + STACK, y, 0, { load: 'none', high: HIGH[n][i], look: i + 1 }));
  const light = (i: number, x: number, v: number) => put('curtain', i, 7, x, v, 90, { width: 1.5 });
  return {
    items: [
      ...into(enter, [belt, { ...WAY, speed: 0.6, length: 10.2 }]), ...feeds, ...lettered(lanes, 'Lane'), ...lettered(pallets, 'Pallet'),
      // Only trucks get to the pallets, through the light curtains.
      put('fence', 0, 2, 0, 0, 0, { door: 'none' }, [[-10.4, along + FEED + FENCE], [-18.4, along + FEED + FENCE], [-18.4, along - FEED - FENCE], [-10.4, along - FEED - FENCE], [-10.4, along + FEED + FENCE]]),
      put('fence', 1, 2, 0, 0, 0, { door: 'none' }, [[-4.4, -2.36], [-4.4, y - FENCE], [9, y - FENCE], [9, -2.1]]),
      ...FEEDS.map(([x, by], i) => light(i, x + by * FEED, along + by * (FEED + FENCE))), ...xs.map((x, i) => light(3 + i, x + STACK, y - FENCE)),
      byHand, put('carrier', 0, 1, -9, along - 1.4, 90, { from: byHand.id, to: belt, look: 2 + 3 * n }),
      ...[-1, 1].map((e, i) => put('dock', i, 2, e * END, 2 - SIDE, e < 0 ? 180 : 0, { stands: 'wall', look: 2 * n + i + 1 })),
      ...[-2.4, -4, -5.6].map((v, i) => put('truck', i, 3, 12.4, v, 180, { look: (3 * n + i) % 5 + 1, pace: 1.8 })),
      put('area', 0, 1, 12.4, -4, 0, { length: 2.4, width: 5, color: 'blue' }),
      put('rack', 0, 1, END - 0.95, -4.7, 180, { bays: 2, look: 3 * n + 2 }),
      put('lane', 0, 1, 0, 2 - SIDE, 0, { width: 1.8, color: 'yellow' }, [[2.4 - END, 0], [END - 2.4, 0]]),
      put('passer', 0, 2, 15, -7, 0, { look: 3 * n + 2, walks: 'about' }), put('passer', 1, 2, -6.5, -9, 90, { look: 3 * n + 4, walks: 'about' }),
    ],
    robots: [
      ...FEEDS.map(([x, by], i) => arm('armor-kuka-kr16', 'vacuum_pad', at(x, along + by * FEED, by * -135), { from: feeds[i].id, to: belt, stand: 0.6 })),
      ...xs.map((x, i) => arm('armor-kawasaki-rs025n', 'vacuum_pad', at(x, y, 45), { from: lanes[i].id, to: pallets[i].id, stand: 0.5 })),
    ],
  };
}

const [front, back] = [half(0), half(1)];

export const parcels: Ready = {
  id: 'parcels',
  name: 'Sorting center',
  items: [thing('hall-1', 0, 0, 0, { type: 'warehouse', length: 2 * END, width: 2 * SIDE, height: 7, floor: 'grey' }), SORTER, ...front.items, ...back.items],
  robots: [...front.robots, ...back.robots],
  places: [spot(-15, 8), spot(15, -8, 180), spot(-12, 7.8), spot(12, -7.8, 180)],
  seen: { turn: -145, lift: 34, room: 1 },
};
