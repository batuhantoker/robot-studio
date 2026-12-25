/** A built robot as part of a web address, and back: `build=<base>.<arm>.<tool>.<x mm>.<y mm>.<turn °>.<load g>`, what it is `for`, and its `name`. */
import { isPurpose } from '../purpose/table';
import { type RobotBuild, parseBuild } from './recipe';

/** Catalog ids hold no dots. */
const ID = /^[\w-]+$/;
const LONGEST_NAME = 60;
/** Per metre, radian and kilogram. */
const MILLI = 1000, DEGREES = 180 / Math.PI;
/** What the numbers are when they aren't given. */
const MIDDLE = 0, LOAD = 1;

const whole = (v: number): number => Math.round(v) || 0;

/** From -179° to 180°, so that one direction has one text. */
function wholeTurn(yaw: number): number {
  const turn = whole(yaw * DEGREES);
  return turn - 360 * Math.ceil((turn - 180) / 360) || 0;
}

/** The recipe in one word; two builds with the same one are the same robot. Defaults are left out from the end. */
export function recipeText({ base, arm, tool, at, load }: RobotBuild): string {
  const numbers = [whole(at.x * MILLI), whole(at.y * MILLI), wholeTurn(at.yaw), whole(load * MILLI)];
  const plain = [MIDDLE, MIDDLE, MIDDLE, LOAD * MILLI];
  while (numbers.length && numbers[numbers.length - 1] === plain[numbers.length - 1]) numbers.pop();
  return [base, arm, ...(tool || numbers.length ? [tool ?? ''] : []), ...numbers].join('.');
}

/** Null for a text that names no base or no arm. */
export function readRecipe(text: string): RobotBuild | null {
  const [base, arm = '', tool, x, y, turn, load] = text.split('.');
  if (!ID.test(base) || !ID.test(arm)) return null;
  const read = (s: string | undefined, per: number) => (s ? Number(s) / per : undefined);
  return parseBuild({ base, arm, tool, at: { x: read(x, MILLI), y: read(y, MILLI), yaw: read(turn, DEGREES) }, load: read(load, MILLI) });
}

/** A name as it may stand in a title: one line, no hidden characters, not endless. */
export const plainName = (name: string): string => name.replace(/\s+/g, ' ').replace(/\p{C}/gu, '').trim().slice(0, LONGEST_NAME).trim();

/** What the address of a built robot carries. A robot called after its parts needs no name in it. */
export const buildQuery = (build: RobotBuild, name: string | null): Record<'build' | 'for' | 'name', string | null> => ({ build: recipeText(build), for: build.purpose ?? null, name });

/** The robot an address asks for, or null when it asks for none that can be read. */
export function readBuildQuery(q: URLSearchParams): { build: RobotBuild; name: string | null } | null {
  const build = readRecipe(q.get('build') ?? ''), purpose = q.get('for');
  return build && { build: isPurpose(purpose) ? { ...build, purpose } : build, name: plainName(q.get('name') ?? '') || null };
}
