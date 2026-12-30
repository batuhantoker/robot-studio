/** The machines, in the order they are offered. */
import type { Kind } from '../kind';
import { tunnel } from '../line/places/tunnel';
import { gluer } from './gluer';
import { holder } from './holder';
import { inspection } from './inspection';
import { lathe } from './lathe';
import { mill } from './mill';
import { press } from './press';
import { sealer } from './sealer';

export const MACHINES: readonly Kind[] = [mill, lathe, press, sealer, inspection, holder, gluer, tunnel];
