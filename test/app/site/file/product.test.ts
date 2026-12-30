/** What a line builds as a file: written out in full, and read back as the same. */
import { describe, expect, it } from 'vitest';
import { productFile, productIn } from '@/app/site/file/product';
import { type SiteFile, textOf } from '@/core/site/file/write';
import { knows, productOf, products } from '@/core/site/products/all';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf, slugOf } from '@/core/site/products/own/id';
import { sizeOf } from '@/core/site/products/own/make';
import { buildable } from '../../../support/site/made';

const PACK: OwnData = { name: 'Battery pack', one: 'pack', parts: { tray: { size: [1.8, 1.2, 0.15], at: [0, 0, 0], mass: 40 }, lid: { size: [1.8, 1.2, 0.02], at: [0, 0, 0.15], mass: 8 } } };
/** By its id, once a stage has it as one of its own. */
const own = (data: OwnData): [string, OwnData] => { const id = idOf(data); knows({ [id]: data }); return [id, data]; };
const read = (file: SiteFile | string) => productIn(typeof file === 'string' ? file : textOf(file), 'own.json');

describe('the file of what a line builds', () => {
  it.each(products().map((p) => [p.id]))('has a %s of your own in it that is just like the ready-made one', (id) => {
    const file = productFile(id), { it: data } = read(file), [mine] = own(data!), [was, now] = [productOf(id), productOf(mine)];
    expect([now.label, sizeOf(now), now.steps, now.colours, Object.keys(now.sets)]).toEqual([`Own ${was.one}`, sizeOf(was), was.steps, was.colours, Object.keys(was.sets)]);
    // For the command line, which runs it as it is.
    expect(file).toMatchObject({ name: `Own ${was.one} plant`, stage: id === 'battery' ? 'batteries' : 'cars', builds: slugOf(data!) });
  });

  it('has all parts of one that is made up of parts, with the size it has here', () => {
    const [id, data] = own({ like: 'cabinet', name: 'Tall cabinet', size: [0.8, 0.6, 2.2] }), { products: all, builds } = productFile(id, data), its = all![builds!];
    expect([builds, 'parts' in its && Object.keys(its.parts), its.name]).toEqual(['tall-cabinet', productOf('cabinet').pieces, 'Tall cabinet']);
    const [again] = own(read(productFile(id, data)).it!);
    expect(sizeOf(productOf(again))).toEqual([0.8, 0.6, 2.2]);
  });

  it('is the very same again where nobody has changed it', () => {
    const [id, data] = own(PACK), [suv, like] = own({ like: 'car', name: 'SUV', size: [4.4, 1.9, 1.6], colors: ['red'] });
    expect([read(productFile(id, data)).it, read(productFile(suv, like)).it]).toEqual([PACK, like]);
  });

  it('has another name for it where a ready-made one has that', () => {
    const [id, data] = own({ like: 'car', size: [4.4, 1.9, 1.6] });
    expect(productFile(id, data).builds).toBe('car-2');
  });
});

describe('a file to build from', () => {
  it('can have several, of which it names one, else the first counts', () => {
    const all = { suv: { like: 'car', size: [4.4, 1.9, 1.6] }, pack: PACK } satisfies SiteFile['products'];
    expect([read({ products: all, builds: 'pack' }).it, read({ products: all }).it, read({ builds: 'cabinet' }).it]).toEqual([PACK, all.suv, { like: 'cabinet' }]);
  });

  it('is told what is wrong with it', () => {
    expect(read({ things: {} }).wrong).toEqual(['It says nothing of what a line builds. That is written down as { "products": { "suv": { "like": "car", "size": [4.4, 1.9, 1.6] } } }.']);
    expect(read({ products: { pack: PACK }, builds: 'packs' }).wrong).toEqual([`builds is ${buildable('pack')}, not “packs”.`]);
    expect(read('{').wrong).toEqual([expect.stringMatching(/^own\.json can’t be read as JSON/)]);
    expect(read({ products: { pack: { ...PACK, parts: { ...PACK.parts, lid: { size: [1.8, 1.2, 0.02], at: [0, 0, 0.15] } } } as unknown as OwnData } }).wrong).toEqual([expect.stringMatching(/^pack: lid needs mass/)]);
  });
});
