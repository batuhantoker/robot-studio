/** The drawing of every kind of thing that can stand on a stage, by its id. */
import { BELTS } from './belts';
import { BUILDING } from './building';
import { CARS } from './cars';
import { MACHINES } from './machines';
import { PEOPLE } from './people';
import { STORAGE } from './storage';

const DRAWN: Record<string, string> = { ...BELTS, ...MACHINES, ...PEOPLE, ...STORAGE, ...BUILDING, ...CARS };

export const isDrawn = (kind: string): boolean => kind in DRAWN;

/** The element that a piece of markup describes. */
export function drawn(markup: string): Element {
  const sheet = document.createElement('template');
  sheet.innerHTML = markup;
  return sheet.content.firstElementChild!;
}

/** 64 × 48; empty for a kind that nobody has drawn yet. */
export const itemArt = (kind: string): Element =>
  drawn(`<svg class="item-art" viewBox="0 0 64 48" fill="none" stroke="#26313d" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${DRAWN[kind] ?? ''}</svg>`);
