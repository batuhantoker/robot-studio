// One hand from its upstream files to public/robots: mounted, homed, licensed, and listed.
import fs from 'node:fs';
import path from 'node:path';
import { copyInto, resetDir } from '../files/output-dir.mjs';
import { checkLicense } from '../licenses/check.mjs';
import { referencedFiles } from '../mjcf/references.mjs';
import { ROBOTS_DIR } from '../paths.mjs';
import { PROSTHETICS_REPOS } from './catalog/repos.mjs';
import { browse, repoDir } from './checkout.mjs';
import { modelJoints, once } from './mjcf-text.mjs';
import { homeValues, motorJoints } from './motors.mjs';
import { fromActuated, fromMjcf, fromXacro } from './sources.mjs';

// Mount yaw, a home keyframe with every joint where its motor puts it, and a note on what changed.
function finish(hand, src) {
  let xml = src.xml;
  if (hand.mount.body) xml = once(xml, new RegExp(`(<body name="${hand.mount.body}"[^>]*?)(\\s*childclass=|>)`), `$1 euler="0 0 ${hand.mount.yaw}"$2`, 'mounted body');
  if (hand.recolor) {
    if (!xml.includes(`rgba="${hand.recolor.from}"`)) throw new Error(`prosthesis ${hand.id}: no geom is rgba ${hand.recolor.from}`);
    xml = xml.replaceAll(`rgba="${hand.recolor.from}"`, `rgba="${hand.recolor.to}"`);
  }
  const home = homeValues(hand, src.prosthesis, modelJoints(xml));
  const driven = new Set(motorJoints(src.prosthesis).map((j) => j.joint));
  const unchained = hand.chains.flatMap((c) => c.joints).filter((n) => !driven.has(n));
  if (unchained.length) throw new Error(`prosthesis ${hand.id}: chain joints with no motor: ${unchained.join(', ')}`);
  if (hand.exclude?.length) {
    const pairs = hand.exclude.map(([a, b]) => `    <exclude body1="${a}" body2="${b}"/>`).join('\n');
    xml = once(xml, /<\/mujoco>\s*$/, `  <contact>\n${pairs}\n  </contact>\n</mujoco>\n`, 'closing </mujoco>');
  }
  xml = once(xml, /<\/mujoco>\s*$/, `  <keyframe>\n    <key name="home" qpos="${home.map((v) => v.toFixed(5)).join(' ')}"/>\n  </keyframe>\n</mujoco>\n`, 'closing </mujoco>');
  const note = `<!-- Robot Studio copy of ${hand.repo}@${PROSTHETICS_REPOS[hand.repo].slice(0, 12)}/${src.from}:\n     ${src.change}${hand.recolor ? '; the mount is recoloured' : ''}${hand.exclude?.length ? `; contact excluded for ${hand.exclude.map((p) => p.join('/')).join(', ')}` : ''}. -->\n`;
  return note + xml.replace(/^<\?xml[^>]*\?>\s*/, '');
}

// A second license that covers part of the files (SoftHand meshes are CC BY 4.0); it must allow republishing.
function extraLicense(root, extra) {
  const text = fs.readFileSync(path.join(root, extra.file), 'utf8');
  if (!extra.expect.test(text) || /NonCommercial|NoDerivatives|ShareAlike/i.test(text)) {
    throw new Error(`${extra.file} no longer reads as ${extra.spdx}`);
  }
  return `\n\n---- ${extra.file} (${extra.spdx}) ----\n\n${text}`;
}

// Writes one hand's studio MJCF, meshes and LICENSE into public/robots/prosthetics and returns its manifest entry.
export async function prosthesisEntry(hand) {
  const root = repoDir(hand.repo);
  // Menagerie keeps a LICENSE per robot, not one for the repository.
  const licenseDir = hand.licenseInDir ? path.join(root, hand.dir) : root;
  const spdx = checkLicense(licenseDir, { dir: hand.licenseInDir ? hand.dir : hand.repo, spdx: hand.spdx });
  const extra = hand.extraLicense ? extraLicense(root, hand.extraLicense) : '';
  const src = hand.xacro ? await fromXacro(hand) : hand.actuated ? await fromActuated(hand) : fromMjcf(hand);
  fs.writeFileSync(path.join(src.dir, hand.xml), finish(hand, src));
  const deps = referencedFiles(src.dir, hand.xml);

  const outRel = `prosthetics/${hand.id}`;
  const dest = path.join(ROBOTS_DIR, outRel);
  resetDir(dest);
  copyInto(src.dir, dest, deps);
  fs.writeFileSync(path.join(dest, 'LICENSE'), fs.readFileSync(path.join(licenseDir, 'LICENSE'), 'utf8') + extra);
  const commit = PROSTHETICS_REPOS[hand.repo];
  const chains = src.chains ?? hand.chains;
  const [chain] = chains;
  const { motorJoint, ...prosthesis } = src.prosthesis;

  return {
    id: hand.id,
    title: hand.title,
    maker: hand.maker,
    vendor: hand.maker,
    dof: chain.joints.length,
    description: hand.description,
    xml: `${outRel}/${hand.xml}`,
    files: deps.map((rel) => `${outRel}/${rel}`),
    chain,
    chains,
    collection: 'prosthetics',
    category: 'hand',
    format: hand.xacro ? 'urdf' : 'mjcf',
    base: 'fixed',
    joints_total: new Set(motorJoints(prosthesis).map((j) => j.joint)).size,
    tags: hand.tags,
    upstream: { repo: hand.repo, commit, path: src.from },
    prosthesis,
    license: {
      spdx: hand.extraLicense ? `${spdx} AND ${hand.extraLicense.spdx}` : spdx,
      file: `${outRel}/LICENSE`,
      source: browse(hand.repo, commit, hand.dir),
    },
  };
}
