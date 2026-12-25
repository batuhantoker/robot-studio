/** Where goods get that ride on conveyors, for hands that work in between them. */
import { turned } from '../../frames';
import type { Port } from '../../kind';
import { type Layout, end } from '../../layout';
import type { Pose } from '../../types';
import type { Walker } from '../walk/walker';

/** They are looked at so often on their way (m). */
const EVERY = 0.12;

/** The way that is left on a conveyor: which way it leads here (rad), how much it bends (rad/m) and climbs (m/m), how long it is, and the end it leads to. */
interface Rest {
  heading: number;
  bends: number;
  climbs: number;
  long: number;
  goes: Port | undefined;
}

/** From the nearest end one comes in by to the nearest one leaves by; a feed has only one of them. */
function restOf(ports: readonly Port[], { x, y, z }: Pose): Rest {
  const far = ({ at }: Port) => Math.hypot(at.x - x, at.y - y), [comes, goes] = (['in', 'out'] as const).map((way) => ports.filter((p) => p.way === way).sort((a, b) => far(a) - far(b))[0]);
  if (!comes || !goes) return { heading: (comes ?? goes!).at.yaw, bends: 0, climbs: 0, long: goes ? far(goes) : Infinity, goes };
  const bend = turned(goes.at.yaw - comes.at.yaw), part = far(comes) / (far(comes) + far(goes) || 1), straight = Math.hypot(goes.at.x - comes.at.x, goes.at.y - comes.at.y);
  const whole = Math.abs(bend) < 0.01 ? straight : (straight * bend) / (2 * Math.sin(bend / 2)), long = whole * (1 - part);
  return { heading: comes.at.yaw + bend * part, bends: bend / whole, climbs: long > 0 ? (goes.at.z - z) / long : 0, long, goes };
}

/** So far on along it. */
function onBy(p: Pose, { heading, bends, climbs }: Rest, by: number): Pose {
  const turn = bends * by, chord = Math.abs(turn) < 1e-6 ? by : (2 * Math.sin(turn / 2)) / bends;
  return { x: p.x + chord * Math.cos(heading + turn / 2), y: p.y + chord * Math.sin(heading + turn / 2), z: p.z + climbs * by, yaw: p.yaw + turn };
}

const next = ({ next: all }: Layout, id: string, port: Port | undefined): string | null => (port && all.get(end(id, port.id))?.item) ?? null;

/** Whether goods come by there by themselves: a conveyor that runs. */
export const flows = ({ around }: Walker, item: string): boolean => !!around.layout.items.get(item)?.ports.length && around.says(item)?.state === 'works';

/** Where something on an item is now, and wherever it gets in so many seconds: it rides on as long as no conveyor stands. */
export function ridesTo({ around }: Walker, id: string | null, at: Pose, seconds: number): Pose[] {
  const all = [at], { layout } = around;
  for (let on = id, left = seconds; on !== null && left > 0;) {
    const placed = layout.items.get(on);
    if (!placed?.ports.length || around.says(on)?.state === 'blocked') break;
    const from = all[all.length - 1], rest = restOf(placed.ports, from), speed = Number(placed.it.set.speed) || 0.3, by = Math.min(rest.long, left * speed), n = Math.ceil(by / EVERY);
    for (let i = 1; i <= n; i++) all.push(onBy(from, rest, (by * i) / n));
    left -= by / speed;
    on = by < rest.long ? null : next(layout, on, rest.goes);
  }
  return all;
}
