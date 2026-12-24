/** Halls, fences and what marks the floor. */
import type { Kind } from '../kind';
import { area } from './area';
import { column } from './column';
import { gate } from './gate';
import { hall } from './hall';
import { lane } from './lane';

export const BUILDING: readonly Kind[] = [hall, gate, column, lane, area];
