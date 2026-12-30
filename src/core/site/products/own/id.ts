/** What a stage's own product is called by its goods and settings. That comes from all it is made of: another size makes it another product, so nothing that was worked out for the one before is taken for it. */
import { type OwnData, isLike } from './data';

/** Stands between the name and the rest, and in no name of a ready-made one. */
const MARK = '~';

/** 53 bits of a text, as cyrb53 mixes them. */
function sum(text: string): number {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}

/** Its name in small letters, for files and to be recognized by: 'big-fridge'. */
export const slugOf = (data: OwnData): string =>
  (data.name ?? (isLike(data) ? data.like : '')).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'product';

export const idOf = (data: OwnData): string => `${slugOf(data)}${MARK}${sum(JSON.stringify(data)).toString(36)}`;
export const isOwn = (id: string): boolean => id.includes(MARK);
