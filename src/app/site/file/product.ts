/** What a line builds as a file of its own: written out in full to start from, and read back. */
import { isAlike } from '../../../core/site/edit/lines/built';
import { builtIn, isAny } from '../../../core/site/file/owns';
import { isObject } from '../../../core/site/file/words';
import { type SiteFile, fileOf } from '../../../core/site/file/write';
import { productOf } from '../../../core/site/products/all';
import { type OwnData, isLike } from '../../../core/site/products/own/data';
import { sizeOf } from '../../../core/site/products/own/make';
import { READY } from '../../../core/site/ready/all';
import { cars } from '../../../core/site/ready/cars';
import { written } from './source';
import { type Read, no } from './stage';

const HOW = '{ "products": { "suv": { "like": "car", "size": [4.4, 1.9, 1.6] } } }';

/** The ready-made stage that builds such a thing already, else the car plant: that gives its robots other pieces. */
const plantFor = (id: string) => READY.find(({ items }) => items.some(({ set: { product } }) => product && isAlike(String(product), id))) ?? cars;

/** With all of its parts, or like the car in another size where its shape is no matter of data. A ready-made plant builds it, so that the command line can run the file as it is. `own` is what the stage has it written down as. */
export function productFile(id: string, own?: OwnData): SiteFile {
  const its = productOf(id), { data, colours: colors } = its, name = own ? its.label : `Own ${its.one}`;
  const all: OwnData = data ? { ...data, name } : { like: own && isLike(own) ? own.like : id, name, size: sizeOf(its), colors };
  const { products } = fileOf({ id: 'file', name, items: [], products: { [id]: all } });
  return { name: `${name} plant`, stage: plantFor(id).id, products, builds: Object.keys(products!)[0] };
}

/** The one that all lines of a file build, else the first that is written down in it. */
export function productIn(text: string, name: string): Read<OwnData> {
  const { file, wrong } = written(text, name);
  if (wrong.length) return no(...wrong);
  const { products, builds = isObject(products) ? Object.keys(products)[0] : undefined } = file;
  if (builds === undefined) return no(`It says nothing of what a line builds. That is written down as ${HOW}.`);
  const built = builtIn(products, wrong), id = built.idFor(builds);
  if (!id && !wrong.length) wrong.push(`builds ${isAny(built)}, not “${builds}”.`);
  return id && !wrong.length ? { it: built.owns[id] ?? { like: id } } : no(...wrong);
}
