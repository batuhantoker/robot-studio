/** The machines, in the order they are offered. */
import type { Kind } from '../kind';
import { lathe } from './lathe';
import { mill } from './mill';

export const MACHINES: readonly Kind[] = [mill, lathe];
