/** How what is counted or built is spoken of. */

/** One and several of them: "car", "cars". */
export interface Called {
  one: string;
  many: string;
}

/** Just its words, of a product or whatever else has them. */
export const called = ({ one, many }: Called): Called => ({ one, many });

/** "a car", "an engine". */
export const aOf = ({ one }: Called): string => `${/^[aeiou]/i.test(one) ? 'an' : 'a'} ${one}`;

/** To begin a sentence with. */
export const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);
