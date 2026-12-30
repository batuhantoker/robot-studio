/** The name on the boxes of a line: whatever is built there, all of it is on the plate. */
import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { plate } from '@/scene/site/line/plate';

/** Half as wide as high, like most letters. */
const long = (words: string, font: string) => words.length * 0.5 * Number(/([\d.]+)px/.exec(font)![1]);

it('is as large as it can be with every letter on it', () => {
  const drawn: { words: string; long: number }[] = [], g = { font: '', measureText: (words: string) => ({ width: long(words, g.font) }), fillText: (words: string) => drawn.push({ words, long: long(words, g.font) }), fillRect() {} };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => g }) });
  for (const words of ['Cars in', 'Battery packs out', 'Own large battery packs with ten modules out']) plate(new THREE.Group(), words, '#123456', { y: 1 });
  expect(drawn.map((d) => [d.words, Math.round(d.long)])).toEqual([['Cars in', 7 * 64], ['Battery packs out', 940], ['Own large battery packs with ten modules out', 940]]);
});
