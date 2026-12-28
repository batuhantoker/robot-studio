/** The grid things stand on where nothing else catches them, and how a spot is carried to another in numbers as short as they were meant. */
import { into, out, turned } from '../../frames';
import type { Spot } from '../../types';
import { GRID } from '../place';
import type { Reach } from './catches';

/** To this things stand when nothing is to catch (m). */
export const FINE = 0.01;
/** What adding up leaves behind the last digit that means something. */
const DUST = 1e-11;

export const stepOf = ({ ends, edges }: Reach): number => (ends || edges ? GRID : FINE);

/** 0.3 for 0.30000000000000004, and anything that isn't as short as that as it is. */
export function neat(v: number): number {
  const short = Math.round(v * 1e4) / 1e4;
  return Math.abs(short - v) < DUST ? short + 0 : v;
}

/** The same for a turn: to a tenth of a degree where it is one, reckoned as everywhere else, or its last digit would differ. */
function neatTurn(a: number): number {
  const turn = turned(a), tenths = Math.round((turn * 1800) / Math.PI), short = (tenths === -1800 ? Math.PI : ((tenths / 10) * Math.PI) / 180) + 0;
  return Math.abs(turned(short - turn)) < DUST ? short : turn;
}

export const neatSpot = ({ x, y, yaw }: Spot): Spot => ({ x: neat(x), y: neat(y), yaw: neatTurn(yaw) });

export const stepped = (v: number, step: number): number => neat(Math.round(v / step) * step);

/** Where something from `was` ends when it is pulled `by`. Its own place counts like one on the grid, so that a hand that shakes moves nothing. */
export const stopped = (was: number, by: number, step: number): number => (Math.abs(by) < step / 2 ? was : stepped(was + by, step));

/** From where something is to where it goes. */
export type Move = <P extends Spot>(p: P) => P;

export const shift = (x: number, y: number): Move => (p) => ({ ...p, x: p.x + x, y: p.y + y });

/** All that is held together goes along when `from` goes to `to`. */
export const carry = (from: Spot, to: Spot): Move => (p) => out(to, into(from, p));
