/** Which goods a thing brings, holds or means: those that come with the studio, and the stage's own. Their size, weight, name and color can be changed there, which makes them the stage's own. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { looseData, remade } from '../../../../core/site/edit/goods';
import type { ChoiceField, NumberField } from '../../../../core/site/kind';
import type { Layout } from '../../../../core/site/layout';
import { isLoose, looseOf } from '../../../../core/site/loose/all';
import { colored, renamed, resized, weighed } from '../../../../core/site/loose/change';
import type { LooseData } from '../../../../core/site/loose/data';
import { LARGEST, LEAST, type Loose, WEIGHS, isRound } from '../../../../core/site/loose/make';
import { COLORS } from '../../../../core/site/loose/ready';
import { across } from '../../../../core/site/products/words';
import type { Site } from '../../../../core/site/types';
import { h } from '../../../dom/h';
import { ICON, icon } from '../../../widgets/icons';
import { wordBox } from '../../word';
import { limits, shown, stepped } from '../numbers';
import { numberBox } from './box';
import { type Options, menu } from './menu';
import { type Row, type Subject, rowOf } from './row';

const NAME = 40;
/** An arrow key makes it so much larger (m). */
const STEP = 0.01;
/** One that is round is as wide as it is long. */
const SIDES = [['L', 'Length'], ['W', 'Width'], ['H', 'Height']] as const, ROUND = ['⌀', 'Across'] as const;

const side = (k: number, round: boolean): NumberField => ({ type: 'number', label: round && !k ? ROUND[1] : SIDES[k][1], min: LEAST[k], max: LARGEST[round && !k ? 1 : k], step: STEP, start: LEAST[k], unit: 'm' });
const WEIGHT: NumberField = { type: 'number', label: 'Weight', min: WEIGHS[0], max: WEIGHS[1], step: 1, start: 1, unit: 'kg' };

/** By steps that go with what it weighs: from 6 kg to 6.1, from 20 to 21. */
function heavier(mass: number, by: number): number {
  const step = 10 ** (Math.floor(Math.log10(mass) + 1e-9) - 1);
  return Math.max(step * (Math.round(mass / step) + by), WEIGHS[0]);
}

/** How large it is, and how heavy: "0.6 × 0.4 × 0.22 m, 6 kg". */
const measures = ({ like, size, mass }: Loose): string => `${isRound(like) ? `⌀ ${across([size[0], size[2]], 3)}` : across(size, 3)}, ${shown(mass)} kg`;

/** Those that come with the studio, the stage's own behind them, and at the end what isn't one, as "Nothing". Of two with the same name the later one says how large it is. */
export function offered(f: ChoiceField, { goods = {} }: Site): Options {
  const own: [string, string][] = [], isTaken = (label: string) => [...f.options, ...own].some(([, other]) => other === label);
  for (const id of Object.keys(goods)) {
    const its = looseOf(id)!, label = f.goods!(its), long = `${label}, ${measures(its)}`;
    if (label) own.push([id, [label, long, ...Object.keys(goods).map((_, i) => `${long} (${i + 2})`)].find((name) => !isTaken(name))!]);
  }
  const last = f.options.reduce((n, [id], i) => (isLoose(id) ? i + 1 : n), 0);
  return [...f.options.slice(0, last), ...own, ...f.options.slice(last)];
}

/** Whether what is about a good itself is unfolded: once for all things. */
let isOpen = false;

/** `isMeant` where goods are only told apart by it: nothing there says what they are like. */
export function goodsRow(key: string, f: ChoiceField, { id, set, sets, pulls, desk: { site } }: Subject, isMeant = false): Row {
  let options = '', now: Loose | undefined, size: Vec3 = [0, 0, 0], mass = 0;
  const by = (change: (data: LooseData) => LooseData) => (from: Layout): Site => remade(from.site, id, key, change(looseData(from.site, String(from.items.get(id)!.it.set[key]))!));
  const sized = (k: number, v: number) => { const to = size.map((w, j) => (j === k ? v : w)) as Vec3; return by((data) => resized(data, to)); };

  const list = menu(f.label, f.options, set), text = h('span'), fold = h('button.site-fold', { onclick: () => { isOpen = !isOpen; shows(); } }, text, icon(ICON.chevron));
  const word = wordBox('What it is called here', (name) => sets(by((data) => renamed(data, name))), NAME);
  word.el.className = 'site-word';
  const boxes = SIDES.map(([sign, label], k) => numberBox({
    name: `Its ${label.toLowerCase()} in metres`, title: label, sign,
    take: (v) => sets(sized(k, v)),
    step(steps) {
      size = size.map((v, j) => (j === k ? stepped(side(k, isRound(now!.like)), v, steps) : v)) as Vec3;
      boxes[k].show(shown(size[k], 2));
      pulls(sized(k, size[k]));
    },
  }));
  const weight = numberBox({
    name: 'Its weight in kilograms', title: `Weight: ${limits(WEIGHT)}`, unit: 'kg',
    take: (v) => sets(by((data) => weighed(data, v))),
    step(steps) {
      const to = (mass = heavier(mass, steps));
      weight.show(shown(to));
      pulls(by((data) => weighed(data, to)));
    },
  });
  const color = h('input.site-color', { type: 'color', 'aria-label': 'Its color' }), usual = h('button.icon-btn', { title: 'The color it comes in', 'aria-label': 'The color it comes in', onclick: () => sets(by((data) => colored(data, ''))) }, icon(ICON.close));
  color.addEventListener('input', () => { const to = color.value; pulls(by((data) => colored(data, to))); });

  const about = [
    rowOf({ label: 'Its size', hint: 'How long, wide and high it is' }, h('div.site-size', { role: 'group', 'aria-label': 'Its size' }, ...boxes.map((b) => b.el))),
    rowOf({ label: 'Its weight', hint: 'What a robot has to carry' }, h('div.site-size', {}, weight.el)),
    rowOf({ label: 'Its name', hint: 'What it is called on this stage' }, word.el),
    rowOf({ label: 'Its color', hint: 'To tell it from others' }, h('div.site-which', {}, color, usual)),
  ];
  const line = rowOf({ label: 'What it is', hint: 'Its size, weight, name and color' }, fold);

  function shows(): void {
    line.hidden = !now;
    fold.setAttribute('aria-expanded', String(isOpen));
    for (const row of about) row.hidden = !now || !isOpen;
  }

  return {
    el: h('div.site-rows', {}, rowOf(f, list.el), line, ...about),
    update(v) {
      const all = offered(f, site.plant.layout.site), said = JSON.stringify(all), its = looseOf(v);
      if (said !== options) list.offer(all);
      options = said;
      list.set(String(v));
      now = isMeant ? undefined : its;
      shows();
      if (!now || !its) return;
      const round = isRound(its.like);
      [size, mass, text.textContent, usual.hidden] = [[...its.size], its.mass, measures(its), !its.color];
      boxes.forEach((b, k) => {
        b.el.hidden = round && k === 1;
        b.el.title = `${side(k, round).label}: ${limits(side(k, round))}`;
        b.show(shown(size[k], 2));
      });
      weight.show(shown(mass));
      word.show(its.label);
      const is = its.color ?? COLORS[its.like];
      if (color.value !== is) color.value = is;
    },
  };
}
