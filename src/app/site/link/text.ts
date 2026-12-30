/** A whole stage as a short text for an address, and back. What comes out is what went in. */
import { LIMITS, readSite } from '../../../core/site/saved';
import type { Item, Placement, Settings, Site, Spot } from '../../../core/site/types';
import { fullName, shortName } from './short-names';

/** Stands before it in an address. What comes after a # never goes to a server. */
export const MARK = '#stage=';
/** Comes first in the text, so that links from before a change of form still open. */
const FORM = '1';
/** Of the text, packed or not; a stage at all its limits has about half of it. */
const MOST = 2e6;
/** Unpacked at a time (bytes): it can become a thousand times as long. */
const SLICE = 4096;
/** Eight characters longer than 'deflate-raw', for a sum at the end that gives nearly every damage away. */
const PACKING = 'deflate';

/** One more than a path can have, which is then refused; no kind has this many settings. */
const MANY = LIMITS.corners + 1;

const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const pairs = (v: unknown): [unknown, unknown][] => list(v).slice(0, 2 * MANY).flatMap((a, i, all) => (i % 2 ? [] : [[a, all[i + 1]]]));

const metres = (cm: number): number => cm / 100;
const radians = (tenths: number): number => ((tenths / 10) * Math.PI) / 180;

/** In centimetres or tenths of a degree where a whole number of them is exactly this, else the number itself as a text. */
const written = (v: number, unit: (n: number) => number): number | string => (unit(Math.round(v / unit(1))) === v ? Math.round(v / unit(1)) : String(v));
const read = (v: unknown, unit: (n: number) => number): number => (typeof v === 'number' ? unit(v) : Number(v));

const spotRow = ({ x, y, yaw }: Spot) => [written(x, metres), written(y, metres), written(yaw, radians)];
const spotOf = (x: unknown, y: unknown, yaw: unknown): Spot => ({ x: read(x, metres), y: read(y, metres), yaw: read(yaw, radians) });

/** Zeros at the end of a row are left out, so a row can get longer in a later version. The first is its name, which can be 0. */
function row(name: string | number, ...rest: unknown[]): unknown[] {
  while (rest[rest.length - 1] === 0) rest.pop();
  return [name, ...rest];
}

/** Each setting and its value, one after the other; 0 for none. */
function setRow(set: Settings = {}): unknown[] | 0 {
  const sets = Object.entries(set).flatMap(([k, v]) => [shortName(k), v]);
  return sets.length ? sets : 0;
}
const setOf = (sets: unknown): Record<string, unknown> => Object.fromEntries(pairs(sets).map(([k, v]) => [fullName(k), v]));

/** Items of a kind are mostly numbered one after the other: only a number that isn't the next one is written down. */
function itemRows(items: readonly Item[]): unknown[] {
  const last = new Map<string, number>();
  return items.map(({ id, kind, at, set, name, path = [] }) => {
    const n = Number(id.slice(kind.length + 1)), next = (last.get(kind) ?? 0) + 1;
    last.set(kind, n);
    return row(shortName(kind), ...spotRow(at), setRow(set), name ?? 0, path.length ? path.flatMap((p) => p.map((v) => written(v, metres))) : 0, n === next ? 0 : n);
  });
}

function itemsOf(rows: unknown[]): unknown[] {
  const last = new Map<string, number>();
  return rows.map((r) => {
    const [short, x = 0, y = 0, yaw = 0, sets, name, path, number] = list(r), kind = fullName(short), n = Number(number) || (last.get(kind) ?? 0) + 1;
    last.set(kind, n);
    return { id: `${kind}-${n}`, kind, at: spotOf(x, y, yaw), name, path: pairs(path).map((p) => p.map((v) => read(v, metres))), set: setOf(sets) };
  });
}

const robotRow = ({ key, entry, at, set }: Placement) => row(key, ...spotRow(at), entry ?? 0, setRow(set));

function robotOf(r: unknown): unknown {
  const [key, x = 0, y = 0, yaw = 0, entry, sets] = list(r);
  return { key, entry, at: spotOf(x, y, yaw), set: setOf(sets) };
}

const toText = (bytes: Uint8Array): string =>
  btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

function toBytes(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text.replaceAll('-', '+').replaceAll('_', '/')), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** Slice by slice, and no further than a stage can be: how long it becomes isn't known before. */
async function inflated(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  let at = 0, size = 0, text = '';
  const slices = new ReadableStream<Uint8Array<ArrayBuffer>>({ pull: (to) => (at < bytes.length ? to.enqueue(bytes.subarray(at, (at += SLICE))) : to.close()) });
  const from = slices.pipeThrough(new DecompressionStream(PACKING)).getReader(), utf8 = new TextDecoder();
  for (;;) {
    const { done, value } = await from.read();
    if (done) return text;
    if ((size += value.length) > MOST) {
      await from.cancel();
      throw new RangeError('Too long for a stage');
    }
    text += utf8.decode(value, { stream: true });
  }
}

const deflated = async (text: string): Promise<Uint8Array> =>
  new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream(PACKING))).arrayBuffer());

export async function packed({ id, name, items, robots = [], products, goods }: Site): Promise<string> {
  const owns = goods ? [products ?? 0, goods] : products ? [products] : [];
  for (let plain = JSON.stringify([id, name, itemRows(items), robots.map(robotRow), ...owns]); ; plain += ' ') {
    const text = FORM + toText(await deflated(plain));
    // Some programs leave a _ or - at the end out of a link. With a space more it ends in something else.
    if (!/[-_]$/.test(text)) return text;
  }
}

/** The stage in such a text; null when it was cut short, comes from somewhere else or holds more than a stage can. */
export async function unpacked(text: string): Promise<Site | null> {
  if (text[0] !== FORM || text.length > MOST) return null;
  try {
    const [id, name, items, robots, products, goods] = list(JSON.parse(await inflated(toBytes(text.slice(1)))));
    return readSite({ id, name, products, goods, items: Array.isArray(items) && itemsOf(items.slice(0, LIMITS.items)), robots: list(robots).slice(0, LIMITS.robots).map(robotOf) });
  } catch {
    return null;
  }
}
