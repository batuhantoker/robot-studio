/** Making things longer or wider by an end that is pulled. */
import { flat, into, out, turned } from '../../frames';
import type { Grip, NumberField, Port } from '../../kind';
import { made } from '../../kinds';
import { type Layout, type Placed, meets } from '../../layout';
import type { Item, Pose, Settings, Site, Spot } from '../../types';
import { differing } from '../change';
import { replaced } from '../lines/adjust';
import { SAME, lifted, partner } from '../lines/level';
import { type Dragged, type Hold, type Reach, heldAt, staysFor } from '../snap/catches';
import { type End, endsOf } from '../snap/ends';
import { FINE, carry, neat, neatSpot } from '../snap/grid';

/** The port at the end a grip pulls, if goods cross there. */
const portAt = ({ ports }: Placed, { x, y }: Spot): Port | undefined => ports.find((p) => Math.hypot(p.at.x - x, p.at.y - y) < 0.01);

/** The grips whose end is free, by their place in what its kind says, and where they are: they look the way they are pulled. */
export function handles(layout: Layout, id: string): { grip: number; at: Pose }[] {
  const p = layout.items.get(id);
  return !p ? [] : (p.kind.grips?.(p.it) ?? []).flatMap((g, grip) => {
    const at = out(p.item.at, g.at), port = portAt(p, at);
    return port && partner(layout, id, port.id) ? [] : [{ grip, at: { ...at, z: port?.at.z ?? 0 } }];
  });
}

/** A thing with other settings, the end across from a grip where it was. */
function grown({ item, kind, it }: Pick<Placed, 'item' | 'kind' | 'it'>, { across }: Grip, more: Settings): Item {
  const set = { ...item.set, ...more }, [was, now] = [it, made(kind, { ...item, set })].map((m) => kind.grips!(m)[across].at);
  return { ...item, at: neatSpot(carry(now, out(item.at, was))(flat())), set: differing(kind, set) };
}

const whole = ({ step, min }: NumberField): boolean => Number.isInteger(step) && Number.isInteger(min);

/** What a field can be: in its steps, or to 1 cm where nothing is to catch. */
const fit = ({ min, max }: NumberField, v: number, step: number): number => Math.min(Math.max(neat(min + Math.round((v - min) / step) * step), min), max);

/** The free end of another piece straight ahead that this one reaches, exactly, when it is made longer; at its height, or at one it can take over by itself. */
function ahead(layout: Layout, { item: { id } }: Placed, port: Port, others: readonly End[], from: Spot, by: number, reach: Reach, was?: Hold | null): { far: number; set: Settings; hold: Hold }[] {
  const found = others.flatMap(({ item, port: b }) => {
    const { x, y } = into(from, b.at), off = Math.abs(x - by) - (heldAt(was, b.at) ? staysFor(reach) : 0), straight = Math.abs(y) < SAME && Math.abs(turned(port.at.yaw - b.at.yaw)) < SAME;
    return straight && off <= reach.ends + SAME ? [{ far: x, off, at: b.at, item }] : [];
  });
  return found.sort((a, b) => a.off - b.off).flatMap(({ far, at, item }) => {
    const set = lifted(layout, id, port.id, at.z);
    return set ? [{ far, set, hold: { by: 'end', at, with: item } as const }] : [];
  });
}

/** One end pulled `by` metres the way it looks, from where `layout` has it. The other one stays, and `value` is what the setting has become. `was` is what it held on to a moment ago. */
export function pulled(layout: Layout, id: string, grip: number, by: number, reach: Reach, was?: Hold | null): Dragged & { value: number } {
  const { site, items } = layout, p = items.get(id), g = p?.kind.grips?.(p.it)[grip], field = g && p?.kind.fields[g.field], now = Number(g && p?.it.set[g.field]);
  if (!p || !g || field?.type !== 'number' || !Number.isFinite(by)) return { site, hold: null, value: now || 0 };
  const from = out(p.item.at, g.at), port = portAt(p, from), step = reach.ends || reach.edges || whole(field) ? field.step : Math.min(field.step, FINE);
  const others = port ? endsOf(layout, new Set([id])).others.filter((e) => e.port.way !== port.way) : [];
  if (port && reach.ends > 0) for (const { far, set, hold } of ahead(layout, p, port, others, from, by, reach, was)) {
    const value = neat(now + g.per * far);
    if (value >= field.min && value <= field.max && (!whole(field) || fit(field, value, step) === value)) return { site: replaced(layout, grown(p, g, { [g.field]: value, ...set })), hold, value };
  }
  // An end that would only just meet another, a little out of line, stops before it.
  const crooked = (v: number) => {
    const { x, y } = out(from, flat((v - now) / g.per));
    return port && others.some((e) => meets({ ...port, at: { ...port.at, x, y } }, e.port));
  };
  let value = Math.abs(g.per * by) < step / 2 ? now : fit(field, now + g.per * by, step);
  while (value !== now && crooked(value)) value = Math.abs(value - now) <= step ? now : fit(field, value - Math.sign(value - now) * step, step);
  return { site: value === now ? site : replaced(layout, grown(p, g, { [g.field]: value })), hold: null, value };
}

/** A site in which a piece is made as long as it takes to meet an end that one of its own all but meets; as it was when it can't be. */
export function reaching(site: Site, { kind, item: { id } }: Placed, port: string, to: Pose): Site {
  const item = site.items.find((i) => i.id === id)!, it = made(kind, item), own = kind.ports?.(it).find((q) => q.id === port);
  const g = own && kind.grips?.(it).find(({ at }) => Math.hypot(at.x - own.at.x, at.y - own.at.y) < 0.01), field = g && kind.fields[g.field];
  if (!own || !g || field?.type !== 'number' || whole(field)) return site;
  const end = out(item.at, own.at), { x, y } = into(out(item.at, g.at), to), value = neat(Number(it.set[g.field]) + g.per * x);
  if (Math.max(Math.abs(y), Math.abs(end.z - to.z), Math.abs(turned(end.yaw - to.yaw))) > SAME || value < field.min || value > field.max) return site;
  const longer = grown({ item, kind, it }, g, { [g.field]: value });
  return { ...site, items: site.items.map((i) => (i.id === id ? longer : i)) };
}
