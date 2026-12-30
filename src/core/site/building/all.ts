/** Halls, fences and what marks the floor, in the order they are offered. */
import type { Kind } from '../kind';
import { booth } from '../line/places/booth';
import { area } from './area';
import { bollard } from './bollard';
import { column } from './column';
import { curtain } from './curtain';
import { dock } from './dock';
import { fence } from './fence';
import { gate } from './gate';
import { hall } from './hall';
import { lane } from './lane';
import { rail } from './rail';
import { sign } from './sign';

export const BUILDING: readonly Kind[] = [hall, gate, dock, column, lane, area, fence, curtain, bollard, rail, sign, booth];
