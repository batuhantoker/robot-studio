/** The people, in the order they are offered. */
import type { Kind } from '../kind';
import { carrier } from './carrier';
import { operator } from './operator';
import { passer } from './passer';

export const PEOPLE: readonly Kind[] = [operator, carrier, passer];
