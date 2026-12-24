/** Where an arm stands on a deck: kept on it, pulled to the usual spot, turned, and said in words. */
import type { Deck } from './parts/types';
import type { Place } from './recipe';

type Free = Pick<Deck, 'size' | 'middle'>;

/** An arm dragged this close to being in line with the usual spot goes into line, as a share of the deck. */
const PULL = 0.04;
/** Dragged, it goes in steps of this (m). */
const STEP = 0.005;
const QUARTER = Math.PI / 2;

/** In whole millimetres, so what the address says is what stands there. */
const mm = (v: number): number => Math.round(v * 1000) / 1000 || 0;

/** The least and the most the arm's place may be, ahead and across (m). A foot wider than the free area stays in its middle. */
export function freedom({ size, middle = [0, 0] }: Free, radius: number): { ahead: [number, number]; across: [number, number] } {
  const range = (length: number, centre: number): [number, number] => {
    const room = length / 2 - radius;
    return room < 0.001 ? [mm(centre), mm(centre)] : [Math.ceil((centre - room) * 1000 - 1e-6) / 1000, Math.floor((centre + room) * 1000 + 1e-6) / 1000];
  };
  return { ahead: range(size[0], middle[0]), across: range(size[1], middle[1]) };
}

const within = (v: number, [least, most]: [number, number]): number => mm(Math.min(Math.max(v, least), most));

/** The nearest place with the whole foot on the deck. */
export function onDeck(deck: Free, radius: number, at: Place): Place {
  const { ahead, across } = freedom(deck, radius);
  return { x: within(at.x, ahead), y: within(at.y, across), yaw: turned(at.yaw) };
}

/** As `onDeck`, for a hand that can't hit the usual spot by itself. */
export function dragged(deck: Free, radius: number, at: Place): Place {
  const settle = (v: number, length: number) => (Math.abs(v) < PULL * length ? 0 : Math.round(v / STEP) * STEP);
  return onDeck(deck, radius, { x: settle(at.x, deck.size[0]), y: settle(at.y, deck.size[1]), yaw: at.yaw });
}

/** The same direction as an angle above -180° and up to 180°. */
export function turned(yaw: number): number {
  const turns = Math.ceil((yaw - Math.PI) / (2 * Math.PI) - 1e-9);
  return yaw - turns * 2 * Math.PI || 0;
}

/** On to the next quarter, to the left. */
export const nextQuarter = (yaw: number): number => turned((Math.floor(yaw / QUARTER + 1e-6) + 1) * QUARTER);

const cm = (v: number): string => `${+(Math.abs(v) * 100).toFixed(1)} cm`;

/** "3 cm ahead, 5 cm left" */
export function placeText({ x, y }: Place): string {
  const parts = [x ? `${cm(x)} ${x > 0 ? 'ahead' : 'back'}` : '', y ? `${cm(y)} ${y > 0 ? 'left' : 'right'}` : ''].filter(Boolean);
  return parts.join(', ') || 'Usual spot';
}
