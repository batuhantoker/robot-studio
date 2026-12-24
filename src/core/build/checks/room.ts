/** Whether the arm's foot finds room on the base's deck. */
import { stop } from './answer';
import type { Finding, Loadout } from './types';
import { cm } from './words';

/**
 * How much of its radius a foot may hang over an edge. Its bolts sit further in: a UR5e's on a 132 mm circle under a 151 mm foot,
 * https://www.universal-robots.com/manuals/EN/PDF/SW5_25_1/user-manual-UR5e-PDF_online/710-965-00_UR5e_User_Manual_en_Global.pdf
 */
const OVERHANG = 0.1;
const EDGES = ['front', 'back', 'left', 'right'];

export function roomOnDeck({ base, arm, at, names }: Loadout): Finding | null {
  const { radius } = arm.foot, { size: [along, across], middle = [0, 0] } = base.deck, seat = (1 - OVERHANG) * radius;
  const free = Math.min(along, across);
  if (2 * seat > free) return stop('arm', 'Too wide', `The ${names.arm} is ${cm(2 * radius)} across at its foot; the ${names.base} has room for ${cm(free)}.`);
  // How far the middle of the foot is past each edge; below zero on the deck.
  const x = at.x - middle[0], y = at.y - middle[1], past = [x - along / 2, -x - along / 2, y - across / 2, -y - across / 2], most = Math.max(...past);
  // A foot placed right at the limit still fits.
  if (most + seat < 1e-6) return null;
  return stop('arm', 'Off the deck', `The ${names.arm} hangs ${cm(most + radius)} over the ${EDGES[past.indexOf(most)]} edge of the deck.`);
}
