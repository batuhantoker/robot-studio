/** The twelve purposes, in the order they are asked in. */
import table from './purposes.json';
import type { Purpose } from './types';

export type PurposeId = keyof typeof table;

export const PURPOSES = table as unknown as Record<PurposeId, Purpose>;
export const PURPOSE_IDS = Object.keys(table) as PurposeId[];

export const isPurpose = (v: unknown): v is PurposeId => typeof v === 'string' && Object.hasOwn(table, v);
