/** How what is counted or built is spoken of. */

/** One and several of them: "car", "cars". */
export interface Called {
  one: string;
  many: string;
}

/** Just its words, of a product or whatever else has them. */
export const called = ({ one, many }: Called): Called => ({ one, many });

/** What is spoken of where nothing else is known. */
export const PART: Called = { one: 'part', many: 'parts' };

/** "3 cars". */
export const counted = (n: number, { one, many }: Called): string => `${n} ${n === 1 ? one : many}`;

/** "a car", "an engine". */
export const aOf = ({ one }: Called): string => `${(/^\p{Lu}{2}/u.test(one) ? /^[AEFHILMNORSX]/ : /^[aeiou]/i).test(one) ? 'an' : 'a'} ${one}`;

/** One of what has that name, amid a sentence: "fridge" for "Fridge", but "SUV". */
export const nounOf = (name: string): string => (/^\p{Lu}(?!\p{Lu})/u.test(name) ? name[0].toLowerCase() + name.slice(1) : name);

/** "boxes", "batteries", "fridges". */
export const pluralOf = (one: string): string => (/(?:s|x|z|ch|sh)$/i.test(one) ? `${one}es` : /[^aeiou]y$/i.test(one) ? `${one.slice(0, -1)}ies` : `${one}s`);

/** "4.4 × 1.9 × 1.6 m". */
export const across = (size: readonly number[], digits = 2): string => `${size.map((v) => +v.toFixed(digits)).join(' × ')} m`;

/** To begin a sentence with. */
export const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);
