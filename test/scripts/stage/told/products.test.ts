/** Every product that comes with the studio can be written out, changed and built. */
import { expect, it } from 'vitest';
import { productFile } from '@/app/site/file/product';
import { over, siteFrom } from '@/core/site/file/read';
import { type SiteFile, fileOf } from '@/core/site/file/write';
import { layout } from '@/core/site/layout';
import { builtAt } from '@/core/site/line/built';
import { products } from '@/core/site/products/all';
import { sizeOf } from '@/core/site/products/own/make';
import { READY, siteOf } from '@/core/site/ready/all';
import { productsTold } from '../../../../scripts/stage/told/products';

it('they are listed with their sizes, and how to see one written down', () => {
  const lines = productsTold().split('\n');
  expect(lines[0]).toMatch(/^product +long, wide, high +as small as +as large as$/);
  expect(lines.slice(1, 1 + products().length).map((l) => l.split(' ')[0])).toEqual(products().map((p) => p.id));
  expect(lines[1]).toMatch(/^car +4 × 1\.8 × 1\.3 m +3\.05 × 1\.3 × 1 m +5\.9 × 2\.4 × 1\.95 m$/);
});

const cars = fileOf(siteOf(READY.find((r) => r.id === 'cars')!, 'x'));
const built = (file: SiteFile) => { const { site, wrong } = siteFrom(over(cars, file)), all = layout(site); return { wrong, of: [...new Set([...all.items].flatMap(([id, { it }]) => ('product' in it.set ? [builtAt(all, id)] : [])))] }; };

it.each(products().map((p) => [p.id, p] as const))('one like a %s is a stage that builds it, whatever is changed about it', (id, like) => {
  const file = productFile(id), { [file.builds!]: data } = file.products!, { wrong, of } = built(file);
  expect(wrong).toEqual([]);
  expect(of.map(({ label, one, box, parts }) => [label, one, sizeOf({ box }).map((v) => +v.toFixed(3)), Object.keys(parts)])).toEqual([[`Own ${like.one}`, expect.any(String), sizeOf(like).map((v) => +v.toFixed(3)), Object.keys(like.parts)]]);
  const long = sizeOf(like).map((v) => +(v * 1.1).toFixed(2)) as [number, number, number], other = built({ ...file, products: { [file.builds!]: { ...data, name: 'Bigger one', size: long } } });
  expect([other.wrong, other.of.map((p) => [p.label, sizeOf(p).map((v) => +v.toFixed(2))])]).toEqual([[], [['Bigger one', long]]]);
});
