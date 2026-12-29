/** The fetched real-robot manifest (studio/public/robots/index.json, made by the fetch script). */
import type { Vec3 } from '../../core/math/linear/vec';
import type { Prosthesis } from '../../core/prosthesis/motors';

export type CatalogTip = { site: string } | { body: string; pos?: Vec3 };

export interface CatalogChain {
  name?: string;
  joints: string[];
  tip: CatalogTip;
}

export interface CatalogRobot {
  id: string;
  title: string;
  maker: string;
  dof: number;
  description: string;
  xml: string;
  files: string[];
  /** Null for view-only models with no movable joint. */
  chain: CatalogChain | null;
  /** Alternative chains (each leg/arm) for branched robots. */
  chains?: CatalogChain[];
  collection?: 'menagerie' | 'armor' | 'prosthetics';
  category?: 'arm' | 'legged' | 'humanoid' | 'mobile' | 'aerial' | 'hand' | 'other';
  format?: 'urdf' | 'mjcf';
  vendor?: string;
  base?: 'fixed' | 'floating' | 'mobile';
  joints_total?: number;
  links_total?: number;
  mesh_count?: number;
  size_mb?: number;
  tags?: string[];
  upstream?: { repo: string; commit: string; path: string };
  gallery_url?: string;
  license: { spdx: string | null; file: string | null; source: string; note?: string };
  /** Prosthetic hands: the motors the wearer drives, and how each moves its joints. */
  prosthesis?: Prosthesis;
}

export interface Catalog {
  version: number;
  menagerie_commit: string;
  robots: CatalogRobot[];
  /** The published pack stores every robot file as `<path>.gz`. */
  encoding?: 'gzip';
}

// Production builds read the robot pack from GitHub Pages (.env.production); dev reads public/robots/.
const BASE: string = import.meta.env.VITE_ROBOTS_BASE || `${import.meta.env.BASE_URL}robots/`;

let ask = (path: string, init?: RequestInit): Promise<Response> => fetch(BASE + path, init);

/** For a program without a page, which knows for itself where the list and the files are. */
export const asksWith = (its: typeof ask): void => {
  ask = its;
};

let current: Catalog | null = null;

export const catalog = (): Catalog | null => current;

/** For a worker, which is given the list that its page has read. */
export const goesBy = (list: Catalog): void => {
  current = list;
};

/** The catalog as it is now, or as last known when it can't be read. */
export async function loadCatalog(): Promise<Catalog | null> {
  try {
    const res = await ask('index.json', { cache: 'no-store' });
    const read: Catalog | null = res.ok && (res.headers.get('content-type') ?? '').includes('json') ? await res.json() : null;
    if (Array.isArray(read?.robots)) current = read;
  } catch {
    // Offline, or cut short while it was being written.
  }
  return current;
}

const fetched = new Map<string, Map<string, Uint8Array>>();
/** So long after they were last asked for they are let go of (ms): the browser has them, and they can be 70 MB. */
const KEPT = 60_000;
let lets: ReturnType<typeof setTimeout> | undefined;

/** Robot files, kept for a while so that twin edits rebuild without fetching them again. */
export async function fetchRobotFiles(robot: CatalogRobot, onProgress?: (done: number, total: number) => void) {
  const cached = fetched.get(robot.id);
  if (cached) return keep(robot.id, cached);
  const files = new Map<string, Uint8Array>();
  let done = 0;
  const suffix = current?.encoding === 'gzip' ? '.gz' : '';
  await Promise.all(robot.files.map(async (path) => {
    files.set(path, await read(path + suffix).catch(() => {
      throw new Error('one of its files didn’t arrive. Check your connection and try again.');
    }));
    onProgress?.(++done, robot.files.length);
  }));
  return keep(robot.id, files);
}

async function read(path: string): Promise<Uint8Array> {
  const res = await ask(path);
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return inflate(new Uint8Array(await res.arrayBuffer()));
}

/** Only the two used last are kept: a twin and its source share an id, and a built robot is a base and an arm. */
function keep(id: string, files: Map<string, Uint8Array>) {
  fetched.delete(id);
  fetched.set(id, files);
  while (fetched.size > 2) fetched.delete(fetched.keys().next().value!);
  clearTimeout(lets);
  lets = setTimeout(() => fetched.clear(), KEPT);
  // A program without a page needn't wait for that.
  (lets as { unref?(): void }).unref?.();
  return files;
}

// A host that serves `.gz` with Content-Encoding has already inflated it, so only real gzip bytes are decoded.
async function inflate(buf: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  if (buf[0] !== 0x1f || buf[1] !== 0x8b) return buf;
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
