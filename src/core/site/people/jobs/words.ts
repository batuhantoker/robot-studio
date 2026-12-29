/** What the user reads about somebody: what they do, where, and with what. */
import { type GoodId, typeOf } from '../../goods';
import type { Layout } from '../../layout';
import type { Say, State } from '../../run/behaviour';

export const say = (state: State, text: string): Say => ({ state, text });

/** What fits beside the rest of a sentence. */
const LONG = 20;

/** "Pallet 2": the name it was given, or its kind and from the second on its number. */
export function nameOf({ items }: Layout, id: string): string {
  const there = items.get(id);
  if (!there) return 'something that is gone';
  const n = Number(/-(\d+)$/.exec(id)?.[1] ?? 1), name = there.item.name || (n > 1 ? `${there.kind.label} ${n}` : there.kind.label);
  return name.length > LONG ? `${name.slice(0, LONG - 2).trimEnd()}..` : name;
}

/** "on Pallet 2", "in CNC mill". */
export const placeOf = (layout: Layout, id: string): string => `${layout.items.get(id)?.kind.group === 'machines' ? 'in' : 'on'} ${nameOf(layout, id)}`;

const TRUCK = 'Waits for the truck to pass';
/** What moves by itself and is let past: a robot at work, or a truck, each part of which has its id and a number. */
export const lets = ({ items }: Layout, id: string): Say => say('waits', items.has(id.split(' ')[0]) ? TRUCK : 'Waits for the robot to pass');

/** "a small box". */
export function aGood(what: GoodId): string {
  const name = typeOf(what).label.toLowerCase();
  return `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
}

/** They read on from somebody's name: "Carrier can’t get to Pallet 2". */
const TROUBLES: Readonly<Record<string, string>> = { lost: 'Can’t get to', far: 'Can’t reach far enough at', robot: 'Has a robot in the way at', tight: 'Has too little room at' };

/** Why they don't get to do what they came for; null when they do. A truck goes on by itself. */
export const troubles = (got: string, where: string): Say | null => (got === 'truck' ? say('waits', TRUCK) : TROUBLES[got] ? say('blocked', `${TROUBLES[got]} ${where}`) : null);
