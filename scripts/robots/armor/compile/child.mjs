#!/usr/bin/env node
// Compiles one prepared robot in its own MuJoCo WASM instance (keeps memory per robot):
// robot.urdf -> robot.xml with collision geoms in group 3, lifted onto z=0, home-pose contacts excluded.
//   node child.mjs <dir relative to public/robots> <category> [root quat w,x,y,z]
import fs from 'node:fs';
import path from 'node:path';
import { parseXml } from '../../mjcf/parse-xml.mjs';
import { ROBOTS_DIR } from '../../paths.mjs';
import { createLoader, readErrors } from '../../verify/compile.mjs';
import { discoverChains } from '../chains/discover.mjs';
import { withHome } from '../../menagerie/studio.mjs';
import { pickChains, placeTips } from '../chains/pick.mjs';
import { writeXml } from '../prepare/xml-write.mjs';
import { bodyMasses, contactPairs, freeRootPairs, lowestPoint } from './measure.mjs';
import { excludeContacts, liftRoots, meshFiles, rotateRoots, setGeomDefaults } from './mjcf-post.mjs';
import { balance, weigh } from './weigh.mjs';

const [rel, category, rootQuat, options] = process.argv.slice(2);
const { home, maxChains, extraGeoms, dropGeoms, polycoef, exclude = [], base, mass, tips, stand } = JSON.parse(options ?? '{}');
const loader = await createLoader();
const { mj } = loader;
const abs = (p) => path.join(ROBOTS_DIR, ...p.split('/'));
const onDisk = (p) => fs.existsSync(abs(p));
const meshNames = () => (onDisk(`${rel}/meshes`) ? fs.readdirSync(abs(`${rel}/meshes`)) : []);
const meshesIn = () => meshNames().map((f) => `${rel}/meshes/${f}`);
let stageCount = 0;

function compileFiles(files, xmlRel) {
  const base = `/c${stageCount++}`;
  const staged = loader.stage(base, files, onDisk);
  if (staged.errors.length) throw new Error(staged.errors.join('; '));
  const res = loader.compile(`${base}/${xmlRel}`);
  if (res.error !== undefined) throw new Error(res.error);
  return { ...res, base, done: () => loader.unstage(base) };
}

function withData(m, fn) {
  const d = new mj.MjData(m);
  try {
    mj.mj_forward(m, d);
    return fn(d);
  } finally {
    d.delete();
  }
}

// A mimic joint's coupling as a polynomial in its leader, where the URDF's linear one is too coarse.
function withPolycoef(xml, coefs) {
  let out = xml;
  for (const [joint, c] of Object.entries(coefs)) {
    const re = new RegExp(`(<joint\\b[^>]*\\bjoint1="${joint}"[^>]*\\bpolycoef=")[^"]*"`);
    if (!re.test(out)) throw new Error(`polycoef: no joint equality drives ${joint}`);
    out = out.replace(re, `$1${c.join(' ')}"`);
  }
  return out;
}

function main() {
  const out = { notes: [] };
  const urdf = compileFiles([`${rel}/robot.urdf`, ...meshesIn()], `${rel}/robot.urdf`);
  mj.mj_saveLastXML(`${urdf.base}/${rel}/robot.xml`, urdf.model);
  urdf.model.delete();
  const root = parseXml(new TextDecoder().decode(mj.FS.readFile(`${urdf.base}/${rel}/robot.xml`)), 'robot.xml');
  urdf.done();
  setGeomDefaults(root);
  if (rootQuat) rotateRoots(root, rootQuat.split(',').map(Number));
  if (stand) liftRoots(root, -stand);

  const save = (tree = root) => fs.writeFileSync(abs(`${rel}/robot.xml`), writeXml(tree));
  const listed = () => [`${rel}/robot.xml`, ...meshFiles(root).map((f) => `${rel}/meshes/${f}`)];
  save();
  // Lifting moves the whole tree rigidly, so contacts measured before the lift still hold after it.
  const pass = compileFiles(listed(), `${rel}/robot.xml`);
  const [minz, pairs] = withData(pass.model, (d) => [lowestPoint(mj, pass.model, d), contactPairs(pass.model, d)]);
  // A floating or mobile robot lost the free root its real model has; a bolted one never had one.
  const atHome = new Set(pairs.map((p) => p.join('\n')));
  const fromRoot = base && base !== 'fixed' ? freeRootPairs(pass.model).filter((p) => !atHome.has(p.join('\n'))) : [];
  pass.model.delete();
  pass.done();
  if (Number.isFinite(minz) && minz < -1e-4) {
    liftRoots(root, -minz);
    out.lift = +(-minz).toFixed(4);
  }
  excludeContacts(root, [...pairs, ...fromRoot, ...exclude]);
  out.excluded = pairs.length + fromRoot.length + exclude.length;
  out.excluded_pairs = { at_home: pairs, free_root: fromRoot, catalog: exclude };
  const measure = (tree) => {
    save(tree);
    const trial = compileFiles(listed(), `${rel}/robot.xml`);
    const masses = bodyMasses(trial.model);
    trial.model.delete();
    trial.done();
    return masses;
  };
  // Not before the contacts are read: flush hulls touch by nanometres, and a rounded inertial parts them.
  if (mass) weigh(root, mass, measure);
  save();
  if (mass?.centre) {
    const trial = compileFiles(listed(), `${rel}/robot.xml`);
    balance(root, mass.centre, withData(trial.model, (d) => [3, 4, 5].map((i) => d.subtree_com[i] - d.xpos[i])));
    trial.model.delete();
    trial.done();
    save();
  }
  let finished = withHome(fs.readFileSync(abs(`${rel}/robot.xml`), 'utf8'), home, rel);
  if (dropGeoms) {
    const rest = finished.replace(new RegExp(`\\s*<geom\\b[^>]*${dropGeoms}[^>]*/>`, 'g'), '');
    // A mesh that nothing shows any more is nothing to download.
    finished = rest.replace(/\s*<mesh name="([^"]+)"[^>]*\/>/g, (asset, name) => (rest.includes(` mesh="${name}"`) ? asset : ''));
  }
  // On the base, or by the name of the body they go with.
  if (typeof extraGeoms === 'string') finished = finished.replace(/<worldbody>\s*<body\b[^>]*>/, `$&${extraGeoms}`);
  else for (const [body, geoms] of Object.entries(extraGeoms ?? {})) finished = finished.replace(new RegExp(`<body name="${body}"[^>]*>`), `$&${geoms}`);
  if (polycoef) finished = withPolycoef(finished, polycoef);
  fs.writeFileSync(abs(`${rel}/robot.xml`), finished);

  for (const f of meshNames()) {
    if (!finished.includes(` file="${f}"`)) fs.rmSync(abs(`${rel}/meshes/${f}`));
  }
  const files = listed().filter((f) => fs.existsSync(abs(f)));
  const final = compileFiles(files, `${rel}/robot.xml`);
  const m = final.model;
  try {
    out.errors = readErrors(final.opened, final.base, files);
    out.ncon = withData(m, (d) => d.ncon);
    const { mjJNT_HINGE, mjJNT_SLIDE } = mj.mjtJoint;
    const types = Array.from(m.jnt_type);
    out.joints_total = types.filter((t) => t === mjJNT_HINGE.value || t === mjJNT_SLIDE.value).length;
    out.free_joints = types.filter((t) => t === mj.mjtJoint.mjJNT_FREE.value).length;
    const groups = Array.from(m.geom_group);
    Object.assign(out, { nbody: m.nbody, nmesh: m.nmesh, neq: m.neq, files });
    Object.assign(out, { visual_geoms: groups.filter((g) => g <= 2).length, collision_geoms: groups.filter((g) => g === 3).length });
    out.verts = Array.from(m.mesh_vertnum).reduce((a, b) => a + b, 0);
    Object.assign(out, pickChains(discoverChains(mj, m), category, maxChains));
    placeTips(out.chains, tips);
  } finally {
    m.delete();
  }
  return out;
}

let result;
try {
  result = main();
} catch (err) {
  result = { error: String(err?.message ?? err).split('\n')[0] };
}
console.log(`@@RESULT ${JSON.stringify(result)}`);
