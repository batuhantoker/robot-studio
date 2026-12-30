/** The Analysis tab of the Stage mode: how much comes through and what sets the pace, then how the robots at work, each thing and everyone else there are doing. */
import type { Layout } from '../../../core/site/layout';
import { type Called, capital } from '../../../core/site/products/words';
import { clock, duration } from '../../../core/site/run/counts/duration';
import { isEnd } from '../../../core/site/run/counts/ends';
import { isPerson, isSomeone } from '../../../core/site/run/counts/leads';
import type { Tally } from '../../../core/site/run/counts/tally';
import { unitAt, unitOf } from '../../../core/site/run/counts/units';
import { verdict } from '../../../core/site/run/counts/verdict';
import { h, replace } from '../../dom/h';
import type { Desk } from '../desk';
import { whoOf } from '../list/groups';
import { nameOf } from '../picked/picked';
import { robotSays } from '../says';
import { flowsOf } from './flows';
import { type Row, SHARES, SHOWN, hide, row, say } from './row';
import { sentence } from './sentence';
import { rateOf, steadily } from './steady';

export interface Watched extends Pick<Desk, 'store' | 'site' | 'robots'> {
  /** Put an operator to work at a machine. */
  addOperator(at: string): void;
}

const HINT = 'Put Parts in at one end of a belt and Parts out at the other, or have a robot work on a Part holder, and this counts what gets done.';

/** The counts under the rate. Nothing is turned down on most stages, so that row comes with the first. */
function counts(): { el: HTMLElement; show(tally: Tally, unit: Called): void } {
  const lines = ['Came in', 'Went out', 'Turned down', 'On the way', ''].map((label) => [h('dt', {}, label), h('dd')]);
  return {
    el: h('dl.kv', {}, ...lines.flat()),
    show({ came, went, turned, onTheWay, takes }, unit) {
      say(lines[4][0], `One ${unit.one} takes`);
      [came, went, turned, onTheWay.length, takes === null ? '–' : duration(takes)].forEach((v, i) => say(lines[i][1], String(v)));
      for (const el of lines[2]) hide(el, !turned);
    },
  };
}

/** A titled list of rows, which stay in place while the same ones are in it. Every one of them is asked for each time. */
function list(aside = ''): { el: HTMLElement; show(title: string, ids: readonly string[], of: (id: string) => Row): void } {
  const title = h('span.cap'), rows = h('div'), el = h('div.section', {}, h('header', {}, title, aside ? h('span.cap.mu', {}, aside) : null), rows);
  return {
    el,
    show(text, ids, of) {
      const now = ids.map((id) => of(id).el);
      say(title, text);
      if (now.length !== rows.childElementCount || now.some((r, i) => r !== rows.children[i])) replace(rows, ...now);
    },
  };
}

export function siteReport({ store, site, robots, addOperator }: Watched): HTMLElement {
  const { plant } = site, { tally } = plant, rows = new Map<string, Row & { shape: string }>(), lists: ReturnType<typeof list>[] = [], steady = steadily();
  const since = h('span.cap.mu'), rate = h('div.big'), count = counts(), told = sentence((id) => site.pick(id), addOperator), hint = h('p.note');
  const an = h('div.cap.mu.site-unit'), figures = h('div', {}, rate, an, count.el, told.el), flows = h('div'), who = list();
  const key = h('div.site-key', {}, ...SHARES.map(({ look, label }) => h('span', { class: look }, label)));
  const el = h('div.site-report', {}, h('div.section', {}, h('header', {}, h('span.cap', {}, 'How it runs'), since), figures, hint), flows, who.el);
  let known: Layout | null = null, seen = false, ran = 0;

  /** The rows there are; those that stay keep their element. */
  const arrange = (layout: Layout, working: readonly string[], people: readonly string[]) => {
    const all = [...(working.length ? [{ title: working.length > 1 ? 'Robots' : 'Robot', ids: working }] : []), ...flowsOf(layout)], there = new Set([...all.flatMap(({ ids }) => ids), ...people]);
    const rowOf = (id: string): Row => {
      const shape = people.includes(id) ? 'who' : isEnd(layout, id) ? 'end' : 'flow', was = rows.get(id), made = was?.shape === shape ? was : { ...row(shape, () => site.pick(id)), shape };
      rows.set(id, made);
      return made;
    };
    for (const id of rows.keys()) if (!there.has(id)) rows.delete(id);
    while (lists.length < all.length) lists.push(list('Last 10 min'));
    all.forEach(({ title, ids }, i) => lists[i].show(title, ids, rowOf));
    who.show(whoOf(layout, people), people, rowOf);
    hide(who.el, !people.length);
    const shown = lists.slice(0, all.length).map((l) => l.el);
    if (shown.length !== flows.childElementCount) replace(flows, ...shown);
    if (shown.at(-1) !== key.parentElement) shown.at(-1)?.append(key);
  };

  const render = () => {
    if (store.state.mode !== 'stage' || el.offsetParent === null) return void (seen = false);
    const { layout } = plant, { items } = layout, fresh = !seen || layout !== known || tally.time < ran, crew = robots.robots(), plays = crew.some(({ key: k }) => robots.doing(k)?.plays);
    const name = (id: string) => nameOf({ store, site, robots }, id), works = (id: string) => !!plant.team.jobOf(id), keys = crew.map((r) => r.key);
    arrange(layout, keys.filter(works), [...[...items].filter(([, p]) => isPerson(p)).map(([id]) => id), ...keys.filter((k) => !works(k))]);
    [known, seen, ran] = [layout, true, tally.time];
    for (const part of [figures, flows]) hide(part, !tally.runs);
    hide(hint, tally.runs);
    if (!tally.runs && !plays) hide(who.el, true);
    say(since, tally.runs ? `${store.state.surroundings.motion ? 'Running' : 'Paused at'} ${clock(tally.time)}` : '');
    say(hint, plays ? HINT : `Nothing runs yet. ${HINT}`);
    for (const r of crew) rows.get(r.key)!.show(r.name, { state: 'waits', ...robotSays(robots.doing(r.key)) });
    if (!tally.runs) return;
    const unit = unitOf(layout);
    say(rate, rateOf(tally));
    say(an, `${capital(unit.many)} an hour`);
    count.show(tally, unit);
    told.show(steady(verdict(plant), fresh), name);
    let off = false;
    for (const [id, r] of rows) {
      const said = plant.says(id), of = tally.of(id);
      if (said) r.show(name(id), said, of, unitAt(layout, id));
      off ||= of.off >= SHOWN && !isSomeone(items.get(id));
    }
    key.classList.toggle('all', off);
  };
  site.watch(render, 4);
  store.on(['mode', 'tab', 'surroundings'], render);
  return el;
}
