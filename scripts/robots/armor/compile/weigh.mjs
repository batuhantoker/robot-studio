// Gives a robot the weight its maker states, shared out as its links' own masses are or, where those are missing, by volume.
import { childrenNamed, element, firstChild } from '../prepare/xml-write.mjs';

// A link without a mass comes out with 1e-4: `boundmass` in prepare/urdf-rewrite.mjs.
const weighs = (kg) => kg > 1.01e-4;
const DENSITY = '1000';

const bodiesIn = (el) => childrenNamed(el, 'body').flatMap((b) => [b, ...bodiesIn(b)]);
const massOf = (body) => Number(firstChild(body, 'inertial')?.attrs.mass ?? 0);
const total = (bodies) => bodies.reduce((sum, b) => sum + massOf(b), 0);
const list = (values, k = 1) => values.map((v) => +(v * k).toPrecision(6)).join(' ');
const dropInertial = (body) => { body.children = body.children.filter((c) => c.name !== 'inertial'); };

// A copy whose links weigh what their collision shapes hold, or their visual ones where they have no others.
// A link with nothing to see is an envelope (Franka's self-collision capsules), not a part.
function solid(root) {
  const copy = structuredClone(root);
  const meshes = new Map(childrenNamed(firstChild(copy, 'asset') ?? element('asset'), 'mesh').map((m) => [m.attrs.name, m]));
  for (const body of bodiesIn(firstChild(copy, 'worldbody'))) {
    dropInertial(body);
    const geoms = childrenNamed(body, 'geom');
    const visual = geoms.filter((g) => g.attrs.group !== undefined);
    const collision = geoms.filter((g) => g.attrs.group === undefined);
    if (!visual.length) continue;
    for (const g of collision.length ? collision : visual) {
      g.attrs.density = DENSITY;
      // Visual meshes are rarely closed, so only their hull has a volume.
      if (g.attrs.mesh) meshes.get(g.attrs.mesh).attrs.inertia = 'convex';
    }
  }
  return copy;
}

function setInertial(body, { mass, pos, quat, inertia }) {
  if (weighs(mass) || weighs(massOf(body))) dropInertial(body);
  if (weighs(mass)) body.children.unshift(element('inertial', { pos: list(pos), quat: list(quat), mass: list([mass]), diaginertia: list(inertia) }));
}

function scale(body, k) {
  const { attrs } = firstChild(body, 'inertial');
  attrs.mass = list([massOf(body)], k);
  attrs.diaginertia = list(attrs.diaginertia.trim().split(/\s+/).map(Number), k);
}

// Links keep their masses, and their shapes say where those sit. A link without a mass is as dense as the others.
function centre(bodies, shapes) {
  const shape = (body) => shapes.get(body.attrs.name);
  const seen = bodies.filter((b) => weighs(shape(b).mass)), stated = seen.filter((b) => weighs(massOf(b)));
  const density = total(stated) / stated.reduce((sum, b) => sum + shape(b).mass, 0);
  for (const body of seen) {
    const k = weighs(massOf(body)) ? massOf(body) / shape(body).mass : density;
    setInertial(body, shape(body));
    scale(body, k);
  }
}

// Where its maker says the whole robot balances, from its first link: the heaviest link's own centre makes up the
// difference to `now`, where it balances so far. Both links stand the same way round.
export function balance(root, at, now) {
  const bodies = bodiesIn(firstChild(root, 'worldbody')), heaviest = bodies.reduce((a, b) => (massOf(b) > massOf(a) ? b : a));
  const { attrs } = firstChild(heaviest, 'inertial'), k = total(bodies) / massOf(heaviest);
  attrs.pos = list(attrs.pos.trim().split(/\s+/).map((v, i) => Number(v) + k * (at[i] - now[i])));
}

// `kg` is the whole robot, `links` what single links weigh where that is known, `byVolume` for a model whose own
// masses are no good, `centresByVolume` for one whose masses are right but sit in the wrong place; `measure` compiles
// a model and returns its bodies' masses by name (measure.mjs).
export function weigh(root, { kg, links = {}, byVolume = false, centresByVolume = false }, measure) {
  const bodies = bodiesIn(firstChild(root, 'worldbody'));
  if (centresByVolume) centre(bodies, measure(solid(root)));
  else if (byVolume || !bodies.some((b) => weighs(massOf(b)))) {
    const shapes = measure(solid(root));
    for (const body of bodies) setInertial(body, shapes.get(body.attrs.name));
  }
  for (const name of Object.keys(links)) {
    if (!bodies.some((b) => b.attrs.name === name && weighs(massOf(b)))) throw new Error(`mass: no link ${name} to weigh`);
  }
  const known = Object.values(links).reduce((sum, v) => sum + v, 0);
  const rest = bodies.filter((b) => weighs(massOf(b)) && !(b.attrs.name in links));
  const k = (kg - known) / total(rest);
  if (!(k >= 0 && k < Infinity)) throw new Error(`mass: cannot share ${kg} kg out over the links`);
  for (const body of rest) scale(body, k);
  for (const body of bodies.filter((b) => b.attrs.name in links)) {
    const own = links[body.attrs.name];
    if (own) scale(body, own / massOf(body));
    else dropInertial(body);
  }
}
