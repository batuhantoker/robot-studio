/** What the things of a line have in common to set: what is built on it, how long each of them is, and how fast it goes. */
import type { ChoiceField, Choices, NumberField } from '../kind';
import { productOf, products } from '../products/all';
import type { Product } from '../products/product';
import { comesAs } from '../products/steps';
import { LINE } from './places/size';

/** What there is to choose from hangs on what is built. */
function by(field: Pick<ChoiceField, 'label' | 'hint'>, choices: (product: Product) => Choices): ChoiceField {
  const kept = new WeakMap<Product, Choices>(), of = ({ product }: Readonly<Record<string, unknown>>) => {
    const its = productOf(product), all = kept.get(its) ?? choices(its);
    kept.set(its, all);
    return all;
  };
  return { type: 'choice', ...field, ...of({}), of };
}

const named = ({ id, label }: Product) => [id, label] as const;

/** Changed on one thing of a line, it is changed on all of them. */
export const PRODUCT = by({ label: 'What is built', hint: 'On all of its line' }, (its) => ({ options: [...products().map(named), ...(products().includes(its) ? [] : [named(its)])], start: products()[0].id }));
export const LENGTH: NumberField = { type: 'number', label: 'Length', min: 2, max: 14, step: 0.1, start: LINE.pitch, unit: 'm' };
export const SPEED: NumberField = { type: 'number', label: 'Speed', min: 0.1, max: 0.8, step: 0.05, start: 0.6, unit: 'm/s' };

/** How far one has come that is there at the start, and one that comes onto the line. */
export const FIRST = by({ label: 'There at the start' }, ({ states }) => ({ options: [['none', 'None'], ...states], start: 'none' }));
export const COMES = by({ label: 'What comes' }, (its) => ({ options: its.states, start: comesAs(its) }));
/** What a conveyor brings: the parts one robot puts on, by turns. */
export const BRINGS = by({ label: 'What it brings' }, ({ sets }) => ({ options: Object.entries(sets).map(([id, { label }]) => [id, label] as const), start: 'left' in sets ? 'left' : Object.keys(sets)[0] }));
