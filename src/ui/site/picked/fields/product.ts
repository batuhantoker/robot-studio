/** What is built on a line: which product that is, how large it is there, and what it is called. A change to that makes it one of the stage's own. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { dataOf, reshaped } from '../../../../core/site/edit/lines/built';
import type { ChoiceField, NumberField } from '../../../../core/site/kind';
import type { Layout } from '../../../../core/site/layout';
import { productOf, products } from '../../../../core/site/products/all';
import { rangeOf, renamed, resized } from '../../../../core/site/products/own/change';
import type { OwnData } from '../../../../core/site/products/own/data';
import { sizeOf } from '../../../../core/site/products/own/make';
import { across } from '../../../../core/site/products/own/read';
import type { Product } from '../../../../core/site/products/product';
import type { Site } from '../../../../core/site/types';
import { h } from '../../../dom/h';
import { productFiles } from '../../files/product';
import { wordBox } from '../../word';
import { limits, shown, stepped } from '../numbers';
import { numberBox } from './box';
import { type Options, menu } from './menu';
import { type Row, type Subject, rowOf } from './row';

const SIDES = [['L', 'Length'], ['W', 'Width'], ['H', 'Height']] as const;
/** An arrow key makes it so much larger (m). */
const STEP = 0.05;
const NAME = 40;

/** The ready-made ones and the stage's own. Of two with the same name the later one says how large it is. */
export function offered({ products: owns = {} }: Site): Options {
  const all = [...products(), ...Object.keys(owns).map(productOf)];
  return all.map((p, i) => [p.id, all.findIndex((o) => o.label === p.label) < i ? `${p.label}, ${across(sizeOf(p))}` : p.label]);
}

export function productRow(f: ChoiceField, { id, set, sets, pulls, desk }: Subject): Row {
  const { site } = desk, files = productFiles(desk, id, () => ({ id: now.id, own: site.plant.layout.site.products?.[now.id] }));
  let options = '', now: Product = productOf(undefined), size: Vec3 = sizeOf(now), sides: NumberField[] = [];
  /** The whole of its line with that changed. */
  const by = (change: (data: OwnData) => OwnData) => (from: Layout): Site => reshaped(from, id, change(dataOf(from.site, String(from.items.get(id)!.it.set.product))));
  const sized = (k: number, v: number) => { const to = size.map((w, j) => (j === k ? v : w)) as Vec3; return by((data) => resized(data, to, productOf)); };
  const list = menu(f.label, f.options, set), word = wordBox('What it is called here', (name) => sets(by((data) => renamed(data, name, productOf))), NAME);
  const boxes = SIDES.map(([sign, label], k) => numberBox({
    name: `Its ${label.toLowerCase()} in metres`, title: label, sign,
    take: (v) => sets(sized(k, v)),
    step(steps) {
      size = size.map((v, j) => (j === k ? stepped(sides[k], v, steps) : v)) as Vec3;
      boxes[k].show(shown(size[k], 1));
      pulls(sized(k, size[k]));
    },
  }));
  word.el.className = 'site-word';
  return {
    el: h('div.site-rows', {},
      rowOf(f, list.el),
      rowOf({ label: 'Its size', hint: 'How long, wide and high it is' }, h('div.site-size', { role: 'group', 'aria-label': 'Its size' }, ...boxes.map((b) => b.el))),
      rowOf({ label: 'Its name', hint: 'What it is called on this stage' }, word.el),
      rowOf({ label: 'As a file', hint: 'To change all of it as text, or to build something of your own' }, h('div.site-files', {}, ...files.els)),
      files.told),
    update(v) {
      const { site: its } = site.plant.layout, all = offered(its), text = JSON.stringify(all), was = now;
      now = productOf(v);
      size = sizeOf(now).map((w) => +w.toFixed(3)) as Vec3;
      if (text !== options) list.offer(all);
      options = text;
      list.set(now.id);
      word.show(now.label);
      if (was !== now || !sides.length) {
        const [least, most] = rangeOf(dataOf(its, now.id), productOf);
        sides = SIDES.map(([, label], k) => ({ type: 'number', label, min: least[k], max: most[k], step: STEP, start: least[k], unit: 'm' }));
        sides.forEach((side, k) => (boxes[k].el.title = `${side.label}: ${limits(side)}`));
      }
      boxes.forEach((b, k) => b.show(shown(size[k], 1)));
    },
  };
}
