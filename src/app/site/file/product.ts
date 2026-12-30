/** What a line builds as a file of its own: written out in full to start from, and read back. */
import { builtIn } from '../../../core/site/file/products';
import { isObject } from '../../../core/site/file/words';
import { type SiteFile, fileOf } from '../../../core/site/file/write';
import { productOf } from '../../../core/site/products/all';
import { type OwnData, isLike } from '../../../core/site/products/own/data';
import { sizeOf } from '../../../core/site/products/own/make';
import { written } from './source';
import { type Read, no } from './stage';

const HOW = '{ "products": { "suv": { "like": "car", "size": [4.4, 1.9, 1.6] } } }';

/** With all of its parts, or like the car in another size where its shape is no matter of data. The car plant builds it, so that the command line can run the file as it is. `own` is what the stage has it written down as. */
export function productFile(id: string, own?: OwnData): SiteFile {
  const its = productOf(id), { data, colours: colors } = its, name = own ? its.label : `Own ${its.one}`;
  const all: OwnData = data ? { ...data, name } : { like: own && isLike(own) ? own.like : id, name, size: sizeOf(its), colors };
  const { products } = fileOf({ id: 'file', name, items: [], products: { [id]: all } });
  return { name: `${name} plant`, stage: 'cars', products, builds: Object.keys(products!)[0] };
}

/** The one that all lines of a file build, else the first that is written down in it. */
export function productIn(text: string, name: string): Read<OwnData> {
  const { file, wrong } = written(text, name);
  if (wrong.length) return no(...wrong);
  const { products, builds = isObject(products) ? Object.keys(products)[0] : undefined } = file;
  if (builds === undefined) return no(`It says nothing of what a line builds. That is written down as ${HOW}.`);
  const built = builtIn(products, wrong), id = built.idFor(builds);
  if (!id && !wrong.length) wrong.push(`builds ${built.names}, not “${builds}”.`);
  return id && !wrong.length ? { it: built.owns[id] ?? { like: id } } : no(...wrong);
}
