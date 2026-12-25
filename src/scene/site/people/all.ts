/** How the people are drawn, by kind. */
import type { Draw } from '../drawing';
import { drawPerson } from './person';

const person: Draw = ({ set }) => drawPerson({ look: Number(set.look) });

export const PEOPLE_DRAWS: Readonly<Record<string, Draw>> = { operator: person, carrier: person, passer: person };
