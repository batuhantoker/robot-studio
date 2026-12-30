/** The line that cars ride on: rollers that carry their skids from place to place, always as high and as wide. */
import { upon } from '../../frames';
import type { NumberField, Port, Solid } from '../../kind';
import { BODY, SKID } from '../../products/car/skid';

/** From one place to the next where a car stops once at each, how high its rollers carry, how wide it is, and how fast a car gets to its pace (m, m/s²). */
export const LINE = { pitch: 6, high: 0.35, wide: 1, starts: 0.4 };
/** So high over the floor the car's own z is 0 (m). */
export const RIDES = LINE.high + BODY;
/** Half of a skid, and the air between two of them (m). */
export const HALF = SKID.long / 2;
export const AIR = 0.3;
/** What a car takes up as it goes by, to each side of the middle and from the floor up, with some air (m). */
export const PASSES = { side: 1.05, high: 2.25 };

export const SPEED: NumberField = { type: 'number', label: 'Speed', min: 0.1, max: 0.8, step: 0.05, start: 0.6, unit: 'm/s' };

export const portOf = (way: 'in' | 'out', x: number): Port => ({ id: way, way, at: upon(LINE.high, x), width: LINE.wide, cars: true });
export const bed = (long: number, x = 0): Solid => ({ part: 'rollers', shape: 'box', at: upon(0, x), size: [long, LINE.wide, LINE.high] });
