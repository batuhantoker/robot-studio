/** The outlines of the car's panels, as they look from the side, from above, along the car or straight onto them, and how far past its own something is. */
import { type Vec3, add, cross, dot, normalize } from '../../../../math/linear/vec';
import { type Path, type Stretch, nose, piece, stretch, tail } from '../body/path';
import { WHEEL } from '../body/surface';
import { ACROSS, WINDOWS } from './across';
import { CORNERS, LINES, arch } from './side';

type Flat = readonly [u: number, v: number];
/** Two ways square to that in which something is looked at, and for glass that way itself: out of it. */
type Look = readonly [u: Vec3, v: Vec3, out?: Vec3];
const X: Vec3 = [1, 0, 0], Y: Vec3 = [0, 1, 0], Z: Vec3 = [0, 0, 1];
const LOOKS = { side: [X, Z], above: [X, Y], along: [Y, Z] } as const;

/** Points a stretch, the height of the lowest edge of each bumper (m), and how far down the rear lamps the light between them goes. */
const MANY = 12, CHIN = { front: 0.075, rear: 0.09 }, BAND = 0.27;

const back = (path: Path): Path => path.map((s) => piece(s, 1, 0)).reverse();
const mirrored = (path: Path): Path => path.map((s): Stretch => (t) => { const [x, y, z] = s(t); return [x, -y, z]; });
/** Its left edge from behind or below to ahead or above, and the lines across that join it to the right one. */
const both = (left: Path, first: Stretch, last: Stretch): Path => [...left, last, ...back(mirrored(left)), piece(first, 1, 0)];

const L = LINES, C = CORNERS, F = WINDOWS.front, R = WINDOWS.rear;
const arc = (x: number, ...degrees: readonly number[]): Stretch => stretch(...degrees.map((a) => arch(x, a)));
/** Round below a bumper, from the left to the right (degrees). */
const chin = (at: typeof nose, z: number): Stretch => stretch(...[57, 46, 35, 23, 12, 0, -12, -23, -35, -46, -57].map((a) => at(a, z)));
/** Straight across the tailgate from lamp to lamp, so far down along the edge of those. */
const band = (t: number): Stretch => { const [x, y, z] = L.inner(t); return stretch([x, y, z], [x, -y, z]); };

/** Once round each pane of glass, from the middle of its lower edge on. */
const paned = (foot: Stretch, side: Stretch, top: Stretch): Path => [piece(foot, 0.5, 0), side, top, ...back(mirrored([side])), piece(foot, 1, 0.5)];
export const PANES = { windscreen: paned(ACROSS.foot, L.screen, ACROSS.header), 'window-rear': paned(WINDOWS.back.under, WINDOWS.back.side, WINDOWS.back.over) };

/** One line round it, or several where it is in pieces. */
const OUTLINES: Record<string, () => readonly [look: keyof typeof LOOKS | 'onto', ...pieces: readonly Path[]]> = {
  'door-front': () => ['side', [L.sillFront, L.doors, L.post, ...back([L.front, L.pillar, L.overFront])]],
  'door-rear': () => ['side', [L.sillRear, L.rear, ...back([L.doors, L.post, L.overRear, L.behind])]],
  windows: () => ['side', [F.over, R.over, R.behind, R.under, F.under]],
  roof: () => ['above', both(back([L.roof]), ACROSS.back, ACROSS.header)],
  windscreen: () => ['onto', PANES.windscreen],
  'window-rear': () => ['onto', PANES['window-rear']],
  bonnet: () => ['above', both([L.bonnet, L.lash], ACROSS.cowl, ACROSS.lip)],
  tailgate: () => ['along', both(back([L.hatch, L.hip, L.inner]), ACROSS.sole, ACROSS.back)],
  'bumper-front': () => ['along', both([arc(WHEEL.front, -13, 0, 25), stretch(arch(WHEEL.front, 25), C.cheek), L.cheek, L.brow, L.lash], chin(nose, CHIN.front), ACROSS.lip)],
  'bumper-rear': () => ['along', both([arc(WHEEL.rear, 192, 180, 155), stretch(arch(WHEEL.rear, 155), C.heel), ...back([L.crown, L.jaw]), ...back([L.inner])], chin(tail, CHIN.rear), ACROSS.sole), [band(0), ...mirrored([piece(L.inner, 0, BAND)]), piece(band(BAND), 1, 0)]],
};

/** `deep` is as far in as glass goes: below that is only the body beside it. */
interface Outline { look: Look; lines: readonly (readonly Flat[])[]; deep: number }
const known = new Map<string, Outline>();

/** Straight onto what is inside such a line. */
function onto(line: readonly Vec3[]): Look {
  const n = normalize(line.map((p, k) => cross(p, line[(k + 1) % line.length])).reduce(add)), u = normalize(cross(Y, n));
  return [u, cross(n, u), n];
}

/** Worked out when somebody first asks for it, as that takes a moment. */
function outlineOf(what: string): Outline {
  const [name, ...pieces] = OUTLINES[what](), all = pieces.map((path) => path.flatMap((s) => Array.from({ length: MANY }, (_, k) => s(k / MANY)))), look = name === 'onto' ? onto(all[0]) : LOOKS[name];
  const deep = look[2] ? Math.min(...all[0].map((p) => dot(p, look[2]!))) : -Infinity;
  known.set(what, { look, deep, lines: all.map((line) => line.map((p): Flat => [dot(p, look[0]), dot(p, look[1])])) });
  return known.get(what)!;
}

/** How far a place on the car is past the outline of a panel (m), less than 0 inside; null for one whose outline nobody has. */
export function past(panel: string, p: Vec3): number | null {
  const what = panel.replace(/-(left|right)$/, '');
  if (!(what in OUTLINES)) return null;
  const { look: [a, b, n], lines, deep } = known.get(what) ?? outlineOf(what), u = dot(p, a), v = dot(p, b), far = Math.min(...lines.map((line) => beyond(line, u, v)));
  return n ? Math.max(far, deep - dot(p, n)) : far;
}

function beyond(line: readonly Flat[], u: number, v: number): number {
  let near = Infinity, isIn = false;
  for (let k = 0, last = line.length - 1; k < line.length; last = k++) {
    const [a, b] = line[last], [c, d] = line[k], du = c - a, dv = d - b, t = Math.min(1, Math.max(0, ((u - a) * du + (v - b) * dv) / (du * du + dv * dv || 1))), eu = u - a - t * du, ev = v - b - t * dv;
    near = Math.min(near, eu * eu + ev * ev);
    if (b > v !== d > v && u < a + (du * (v - b)) / dv) isIn = !isIn;
  }
  return Math.sqrt(near) * (isIn ? -1 : 1);
}
