/** How close a built robot is to its limits, as small bars, and how far it reaches. */
import type { Figures, Gauge } from '../../../core/build/checks/types';
import { cm, kg, sum } from '../../../core/build/checks/words';
import { h, replace } from '../../dom/h';

interface Row {
  el: HTMLElement;
  set(value: string, fill: number | null, level: string): void;
}

function row(label: string, title: string): Row {
  const fill = h('i'), bar = h('div.bar', {}, fill), value = h('b');
  return {
    el: h('div.built-row', { title }, h('span', {}, label), bar, value),
    set(text, share, level) {
      value.textContent = text;
      fill.style.width = `${100 * Math.min(Math.max(share ?? 0, 0), 1)}%`;
      bar.dataset.level = level;
      value.dataset.level = level;
    },
  };
}

const UNKNOWN = 'Not known';
/** "27 of 75 kg" */
function share({ value, limit }: Gauge): string {
  if (value === null) return UNKNOWN;
  return limit === null ? sum(value) : `${sum(value, value > limit ? limit : undefined).replace(' kg', '')} of ${kg(limit)}`;
}

export function figureRows(): { el: HTMLElement; update(f: Figures, stretch: number, high: boolean): void } {
  const deck = row('On the base', 'The arm, its control box, the tool and the load, of what the base carries');
  const wrist = row('On the arm', 'The tool and the load, of what the arm lifts');
  const tip = row('Balance', 'How far the balance point goes toward the edge of the wheels or feet with the arm stretched out');
  const reach = row('Reach', 'How far past its own edge the tool touches the floor or a table in front, pointing straight down');
  const more = h('p.note');
  return {
    el: h('div.built-rows', {}, deck.el, wrist.el, tip.el, reach.el, more),
    update(f, stretch, high) {
      deck.set(share(f.deck), f.deck.fill, f.deck.level);
      wrist.set(share(f.wrist), f.wrist.fill, f.wrist.level);
      const { margin, fill, level } = f.tip;
      tip.set(margin === null ? UNKNOWN : margin < 0 ? 'Tips over' : `${cm(margin)} to spare`, fill, level);
      const { ahead } = high ? f.table : f.floor;
      reach.set(ahead === null ? (high ? 'Not a table' : 'Not the floor') : `${cm(ahead)} ahead`, ahead === null ? null : ahead / stretch, ahead === null ? 'care' : 'plain');
      replace(more, reachText(f, high));
    },
  };
}

/** `high` when its work is on a table: that comes first then. */
function reachText({ floor, table, top, weight }: Figures, high: boolean): string {
  const places: [string, number | null][] = [['On the floor', floor.ahead], ['On a table', table.ahead]], [[here, first], [there, second]] = high ? places.reverse() : places;
  const parts = [
    first === null ? '' : `${here}, from its own edge.`,
    second === null ? '' : `${there} ${cm(second)}.`,
    `Up to ${top.toFixed(1)} m high.`,
    weight === null ? '' : `Weighs ${sum(weight)} by the makers’ figures.`,
  ];
  return parts.filter(Boolean).join(' ');
}
