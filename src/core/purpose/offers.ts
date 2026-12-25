/** The robots a purpose has on offer, their recipes read. */
import { readRecipe } from '../build/link';
import type { RobotBuild } from '../build/recipe';
import { PURPOSES, type PurposeId } from './table';
import type { Stated } from './types';

export type Offered = { says: string } & ({ build: RobotBuild } | { robot: string; lifts: Stated<number>; reaches: Stated<number> });

export const offersFor = (id: PurposeId): Offered[] =>
  PURPOSES[id].robots.map((r) => ('build' in r ? { says: r.says, build: { ...readRecipe(r.build)!, purpose: id } } : r));
