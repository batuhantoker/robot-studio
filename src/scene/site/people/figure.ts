/** Puts a person together from their look: one mesh for the whole body and what it wears. */
import * as THREE from 'three';
import type { Vec3 } from '../../../core/math/linear/vec';
import { BONE } from './bones';
import { ear } from './body/ear';
import { beard, features, lips } from './body/features';
import { type Follows, ease, followsOf } from './body/follow';
import { forearm } from './body/forearm';
import { CUTS, hair, knot, underHair } from './body/hair';
import { hand } from './body/hand';
import { head, headGrid } from './body/head';
import { SOLE, arm, jointsOf, sizeOf, trunk } from './body/measures';
import { HEAD, skull } from './body/skull';
import { collar } from './clothes/collar';
import { helmet } from './clothes/helmet';
import { pocket } from './clothes/pocket';
import { strip } from './clothes/front';
import { shoe } from './clothes/shoe';
import { type Cut, sew } from './clothes/top';
import { legsField, trousers } from './clothes/trousers';
import { vest } from './clothes/vest';
import type { Look } from './looks';
import { CLOTH, HARD, SKIN } from './materials';
import { turnedIn } from './mesh/edge';
import { type Field, away, join, loft, through } from './mesh/field';
import { type Paints, geometryOf } from './mesh/geometry';
import { type Follow, Sheet } from './mesh/sheet';

type Paint = 'top' | 'trim' | 'vest' | 'binding' | 'band' | 'trousers' | 'patch' | 'hair' | 'skin' | 'brow' | 'lips' | 'eye' | 'lash' | 'glove' | 'shoe' | 'cap' | 'sole' | 'welt' | 'lace' | 'helmet' | 'lining' | 'button';

const mixed = (a: string, b: string, share: number): string => `#${new THREE.Color(a).lerp(new THREE.Color(b), share).getHexString()}`;

const paintsOf = ({ skin, hair, top, trousers, shoes, gloves = skin, helmet }: Look): Paints<Paint> => ({
  top: { color: top.color, material: CLOTH }, trim: { color: top.trim, material: CLOTH }, vest: { color: '#f2b51d', material: CLOTH }, binding: { color: '#c08f16', material: CLOTH }, trousers: { color: trousers.color, material: CLOTH }, patch: { color: trousers.patch, material: CLOTH },
  hair: { color: hair.color, material: CLOTH }, skin: { color: skin, material: SKIN }, brow: { color: mixed(hair.color, skin, 0.2), material: SKIN }, lips: { color: mixed(skin, '#8e2f33', 0.5), material: SKIN }, eye: { color: mixed(skin, '#cbc3bc', 0.36), material: SKIN }, lash: { color: mixed(skin, '#1c0f0c', 0.8), material: SKIN }, glove: { color: gloves, material: CLOTH },
  band: { color: '#cdd2d6', material: HARD }, shoe: { color: shoes, material: HARD }, cap: { color: '#232427', material: HARD }, sole: { color: '#1b1c1e', material: HARD }, welt: { color: '#5c6166', material: HARD }, lace: { color: '#8b8f93', material: HARD }, helmet: { color: helmet.color, material: HARD }, lining: { color: '#2a2c30', material: HARD }, button: { color: mixed(top.trim, '#ffffff', 0.45), material: HARD },
});

/** How loose what is worn on the trunk is, from the hips up to the neck (m). */
const SHIRT = { man: through([0, 0.14, 0.32, 0.6, 0.8, 1], [0.019, 0.024, 0.026, 0.014, 0.007, 0.003]), woman: through([0, 0.1, 0.2, 0.36, 0.6, 0.8, 1], [0.014, 0.019, 0.028, 0.034, 0.014, 0.007, 0.003]) };
const JACKET = { man: through([0, 0.05, 0.13, 0.3, 0.6, 0.8, 1], [0.014, 0.02, 0.038, 0.036, 0.024, 0.014, 0.006]), woman: through([0, 0.05, 0.13, 0.32, 0.6, 0.8, 1], [0.01, 0.016, 0.034, 0.045, 0.022, 0.013, 0.005]) };

const cutOf = ({ top, body }: Look): Cut => ({
  hem: top.jacket ? 0.487 : 0.475, loose: (top.jacket ? JACKET : SHIRT)[body.woman ? 'woman' : 'man'], looseArm: top.jacket ? (t) => 0.017 - 0.008 * t : top.short ? (t) => 0.013 + 0.012 * t : (t) => 0.013 - 0.004 * t,
  sleeve: top.short ? 0.42 : 0.965, rows: 9, sleeveRows: top.short ? 8 : 16,
});

/** Everything but the head; gives how far a place is over the edge of what is worn round the neck (m). */
function dress(sheet: Sheet<Paint>, look: Look, bare: Field, follows: Follows, withVest: boolean): (p: Vec3) => number {
  const { body: b, top, gloves } = look, cut = cutOf(look), last = cut.sleeveRows - 1, legs = legsField(b, () => 0.004), { rings, frame } = arm(b), bareArm = loft(rings, frame);
  const sewn = sew(sheet, b, cut, follows, legs.field, (part, r) => ((part === 'trunk' ? top.jacket && !r : (top.jacket || top.short) && r === last) ? 'trim' : 'top')), shirt = sheet.faces.length;
  const cuff = sewn.sleeve[sewn.sleeve.length - 1];
  const onTop = (p: Vec3) => follows.top(p, -0.12);
  turnedIn(sheet, sewn.grid[0], sewn.field, [0, 0, 1], 'top', 0.05, 0.006, onTop);
  turnedIn(sheet, [...cuff, cuff[0]], bareArm, [0, -0.53, 0.85], 'top', 0.025, (p) => bareArm(...p) + 0.004, (p) => follows.arm(follows.alongArm(p)));
  collar(sheet, b, sewn, bare, top.collar, 'trim');
  const throat = sheet.at[sewn.grid[sewn.grid.length - 1][0]][2], open = jointsOf(b).shoulder[2] - 0.2 * sizeOf(b), hem = sheet.at[sewn.grid[0][0]][2] + 0.002;
  if (top.jacket) strip(sheet, sewn.field, { top: throat, low: withVest ? open : hem, half: 0.006, off: 0.003 }, onTop, 'lining');
  else if (top.collar === 'turned') strip(sheet, sewn.field, { top: throat, low: withVest ? open : top.short ? throat - 0.15 : hem, half: 0.0145, off: 0.0018 }, onTop, 'top', 'button');
  if (withVest) {
    const covers = vest(sheet, b, sewn, follows, { cloth: 'vest', rim: 'binding', band: 'band' }), under = new Set(sewn.grid.flat().filter((i) => i >= 0 && covers(sheet.at[i], 0.02)));
    sheet.faces.splice(0, shirt, ...sheet.faces.slice(0, shirt).filter(({ points }) => !points.every((i) => under.has(i))));
    // What is left of the shirt there gives way, so that it doesn't come through when somebody bends.
    for (const i of new Set(sewn.grid.flat())) if (i >= 0 && covers(sheet.at[i], 0.004)) sheet.at[i] = inward(sewn.field, sheet.at[i], 0.009);
  }

  const { leg, hips } = trousers(sheet, b, follows, legs, 0.57 * b.tall, 0.046, (up, c) => (up > 0.225 && up < 0.345 && c < 4 ? 'patch' : 'trousers'));
  // Under what hangs over them they give way too.
  for (const i of hips.flat()) sheet.at[i] = inward(legs.field, sheet.at[i], 0.009 * ease((sheet.at[i][2] - hem) / 0.045 + 0.45));
  turnedIn(sheet, leg[0], legs.field, [0, 0, 1], 'trousers', 0.08);
  pocket(sheet, b, legs, follows, 'trousers', 'patch');
  hand(sheet, b, gloves ? 'glove' : 'skin', gloves ? 0.0012 : 0, top.short ? forearm(sheet, b, follows, cut.sleeve - 0.065) : [], 'skin');
  shoe(sheet, b, { upper: 'shoe', cap: 'cap', sole: 'sole', welt: 'welt', lace: 'lace' });
  const edge = sewn.grid[sewn.grid.length - 1].map((i) => sheet.at[i][2]);
  return ([x, y, z]) => z - edge[Math.round((Math.atan2(y, x + 0.04 * sizeOf(b)) / Math.PI) * (edge.length - 1))];
}

/** A place so far under a surface (m); on the middle line it stays there. */
const inward = (f: Field, p: Vec3, by: number): Vec3 => {
  const n = away(f, p);
  return [p[0] - n[0] * by, p[1] && p[1] - n[1] * by, p[2] - n[2] * by];
};

const ON_HEAD: Follow = [[BONE.head, 1]];

/** The head with its neck, down to a little under the clothes; gives what goes on both sides at once, which is made last. */
function top(sheet: Sheet<Paint>, look: Look, bare: Field, follows: Follows, withHelmet: boolean, over: (p: Vec3) => number): () => void {
  const { body: b, face, hair: worn } = look, s = sizeOf(b), k = HEAD[b.woman ? 'woman' : 'man'], j = jointsOf(b), up = b.tall + SOLE - 0.1305 * k;
  const place = ([x, y, z]: Vec3): Vec3 => [j.head[0] + 0.003 * s + x * k, y * k, up + z * k], f = skull({ woman: b.woman, ...face });
  const withNeck: Field = (x, y, z) => (z > -0.09 ? f(x, y, z) : join(f(x, y, z), bare(...place([x, y, z])) / k, 0.02));
  const follow = (p: Vec3): Follow => {
    const low = Math.min(Math.max((-0.075 - p[2]) / 0.05, 0), 1);
    return low ? [[BONE.head, 1 - low], ...follows.spine(place(p)[2]).map(([i, w]) => [i, w * low] as const)] : ON_HEAD;
  };
  const cut = worn.cut && CUTS[worn.cut], inHair = cut ? underHair(cut) : () => false, grid = headGrid(withNeck);
  // Under the clothes the neck gives way to them.
  for (const row of grid.at) row.forEach((p, c) => {
    const deep = p[2] < -0.1 ? Math.min(Math.max(-over(place(p)) - 0.004, 0) * 0.5, 0.014) / k : 0;
    if (deep) row[c] = inward(withNeck, p, deep);
  });
  const unseen = (p: Vec3) => inHair(p) || (withHelmet && p[2] > 0.085) || (p[2] < -0.1 && over(place(p)) < -0.018);
  const ids = head(sheet, grid, place, follow, (r, c) => (unseen(grid.at[Math.max(r, 0)][c]) && unseen(grid.at[Math.max(r, 0) + 1][Math.min(c + 1, 21)]) ? null : 'skin'));
  grid.at.forEach((row, r) => row.forEach((p, c) => {
    const red = lips(p) * 0.4, grown = (worn.beard ?? 0) * beard(p);
    if (red > 0.02) sheet.tint.set(ids[r][c], ['lips', red]);
    else if (grown > 0.02) sheet.tint.set(ids[r][c], ['brow', grown]);
  }));
  features(sheet, f, face.brows, place, ON_HEAD, { brow: 'brow', eye: 'eye', lash: 'lash' });
  if (!cut || !('falls' in cut)) ear(sheet, f, place, ON_HEAD, 'skin');
  if (cut) hair(sheet, f, cut, place, ON_HEAD, 'hair', withHelmet ? 0.085 : Infinity);
  if (withHelmet) helmet(sheet, place, ON_HEAD, 'helmet', 'lining');
  return () => worn.knot && knot(sheet, worn.knot, place, ON_HEAD, 'hair');
}

/** The whole of them; its `userData.wide` is from the middle to the outside of the clothes over the hips (m), where the hands go past. */
export function figure(look: Look, withHelmet: boolean, withVest: boolean): THREE.BufferGeometry {
  const sheet = new Sheet<Paint>(), follows = followsOf(look.body), skin = trunk(look.body, () => -0.004), [z, ahead, ...neck] = skin[skin.length - 1];
  // The neck goes on behind a collar.
  const bare = loft([...skin, [z + 0.07, ahead + 0.012, ...neck]]);
  const over = dress(sheet, look, bare, follows, withVest), rest = top(sheet, look, bare, follows, withHelmet, over);
  // The front of a shirt isn't the same on both sides: round the trunk the picture goes on.
  sheet.mirror(0, ([u, v]) => (v < 0.5 && u > 0.373 && u < 0.752 ? [0.75 - u, v] : [u, v]));
  rest();
  // The hands are at that height too, further out.
  const made = geometryOf(sheet, paintsOf(look)), { hip } = jointsOf(look.body), { tall } = look.body;
  made.userData.wide = Math.max(...sheet.at.filter(([, y, z]) => Math.abs(z - hip[2]) < 0.05 * tall && y < 0.2 * tall).map(([, y]) => y));
  return made;
}
