// The three ways to a hand's MJCF: its maker's own, expanded from a URDF xacro, or Menagerie's with its actuators.
import fs from 'node:fs';
import path from 'node:path';
import { runHelper } from '../armor/prepare/python.mjs';
import { copyInto } from '../files/output-dir.mjs';
import { createLoader, errorText } from '../verify/compile.mjs';
import { actuatedMotors, autoTips, compileHand, tableGrips } from './actuated.mjs';
import { PROSTHETICS_CACHE, repoDir } from './checkout.mjs';
import { once } from './mjcf-text.mjs';
import { motorJoints, synergyMotors } from './motors.mjs';
import { routeTendon, withTendon } from './tendon.mjs';

// Upstream MJCF (Ability Hand): bolted at the wrist, its four-bar fit as joint equalities, one actuator per motor.
export function fromMjcf(hand) {
  const dir = path.join(repoDir(hand.repo), hand.dir);
  const coupled = motorJoints(hand.prosthesis).filter((j) => j.joint !== j.lead);
  let xml = once(fs.readFileSync(path.join(dir, hand.src), 'utf8'), /^\s*<joint type="free"[^>]*\/>\s*\n/m, '', 'free joint');
  xml = once(xml, /meshdir="\.\/assets"/, 'meshdir="assets"', 'meshdir');
  for (const j of coupled) {
    xml = once(xml, new RegExp(`^\\s*<position[^>]*joint="${j.joint}"[^>]*/>\\s*\\n`, 'm'), '', `${j.joint} actuator`);
  }
  const equality = coupled
    .map((j) => `    <joint name="${j.joint}_coupling" joint1="${j.joint}" joint2="${j.lead}" polycoef="${j.offset} ${j.scale} 0 0 0"/>`)
    .join('\n');
  xml = once(xml, /<\/mujoco>\s*$/, `  <equality>\n${equality}\n  </equality>\n</mujoco>\n`, 'closing </mujoco>');
  return { dir, xml, prosthesis: hand.prosthesis, from: `${hand.dir}/${hand.src}`, change: 'the free joint is removed (mounted at the wrist), and each coupled joint follows its motor through an equality' };
}

let loader = null;

// URDF xacro (SoftHand): expanded without ROS, compiled by MuJoCo, whose URDF import turns <mimic> into equalities.
export async function fromXacro(hand) {
  const { package: pkg, include, instance } = hand.xacro;
  const dir = path.join(PROSTHETICS_CACHE, 'work', hand.id);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const wrap = path.join(dir, 'hand.urdf.xacro');
  fs.writeFileSync(wrap, `<?xml version="1.0"?>\n<robot name="${hand.id}" xmlns:xacro="http://www.ros.org/wiki/xacro">\n` +
    `  <xacro:include filename="$(find ${pkg})/${include}"/>\n  <link name="world"/>\n  ${instance}\n</robot>\n`);
  const urdfPath = path.join(dir, 'hand.urdf');
  const packageDir = path.join(repoDir(hand.repo), hand.dir);
  const used = await runHelper('expand_xacro.py', { input: wrap, output: urdfPath, args: {}, packages: { [pkg]: packageDir } }, dir);
  let urdf = fs.readFileSync(urdfPath, 'utf8')
    .replace(/<gazebo[\s\S]*?<\/gazebo>/g, '')
    .replace(/<transmission[\s\S]*?<\/transmission>/g, '')
    .replace(/<ros2_control[\s\S]*?<\/ros2_control>/g, '')
    .replaceAll(`package://${pkg}/meshes/`, '')
    // Upstream inertials are about 1000× too large; masses from the collision hulls land near the real hand's.
    .replace(/(<robot[^>]*>)/, '$1\n  <mujoco><compiler meshdir="meshes" discardvisual="false" fusestatic="false" strippath="false" ' +
      'inertiafromgeom="true" boundmass="0.001" boundinertia="1e-8"/></mujoco>');
  for (const joint of hand.flipAxes ?? []) {
    const axis = new RegExp(`(<joint name="${joint}"[^>]*>(?:(?!</joint>)[\\s\\S])*?<axis xyz=")([^"]+)(")`);
    urdf = once(urdf, axis, (_, a, xyz, b) => `${a}${xyz.trim().split(/\s+/).map((v) => String(-Number(v))).join(' ')}${b}`, `${joint} axis`);
  }
  const meshes = [...new Set([...urdf.matchAll(/<mesh filename="([^"]+)"/g)].map((m) => m[1]))];
  copyInto(path.join(packageDir, 'meshes'), path.join(dir, 'meshes'), meshes);
  const upstream = [...JSON.parse(used.split('\n').at(-1)).filter((f) => f !== wrap), ...meshes.map((rel) => path.join(packageDir, 'meshes', rel))];

  loader ??= await createLoader();
  const { mj } = loader;
  const base = `/prosthesis/${hand.id}`;
  for (const rel of meshes) {
    mj.FS.mkdirTree(path.posix.dirname(`${base}/meshes/${rel}`));
    mj.FS.writeFile(`${base}/meshes/${rel}`, fs.readFileSync(path.join(dir, 'meshes', rel)));
  }
  mj.FS.writeFile(`${base}/hand.urdf`, urdf);
  let model;
  try {
    model = mj.MjModel.from_xml_path(`${base}/hand.urdf`);
  } catch (err) {
    throw new Error(`prosthesis ${hand.id}: MuJoCo: ${errorText(err)}`);
  }
  mj.mj_saveLastXML(`${base}/hand.xml`, model);
  const tendon = hand.tendon && routeTendon(mj, model, hand);
  model.delete();
  let xml = new TextDecoder().decode(mj.FS.readFile(`${base}/hand.xml`));
  if (tendon) xml = withTendon(xml, tendon, hand.tendon);
  // URDF visuals come out in group 1; collision geoms have no group, so this default hides them.
  xml = once(xml, /(<compiler[^>]*\/>)/, '$1\n\n  <default>\n    <geom group="3"/>\n  </default>', 'compiler');
  return { dir, xml, upstream, prosthesis: synergyMotors(hand, xml), from: `${hand.dir}/${include}`, change: `expanded from xacro and compiled by MuJoCo from URDF, every <mimic> kept as an equality${hand.tendon ? '; a tendon routed through the fingers is added for display' : ''}${hand.flipAxes?.length ? `; axis flipped on ${hand.flipAxes.join(', ')} to mirror the right hand` : ''}` };
}

// A hand that already moves through actuators (MuJoCo Menagerie), stood upright inside one mount body.
export async function fromActuated(hand) {
  const dir = path.join(repoDir(hand.repo), hand.dir);
  loader ??= await createLoader();
  const { mj } = loader;
  const model = compileHand(mj, dir, hand.src, `/hand/${hand.id}`);
  let raw, chains;
  try {
    raw = actuatedMotors(model, hand);
    chains = autoTips(mj, model, hand.chains);
  } finally {
    model.delete();
  }
  const grips = tableGrips(hand, raw);
  const open = grips.find((g) => g.name === 'open').motors;
  const motors = raw.map((m) => ({ ...m, home: open[m.name] }));
  let xml = fs.readFileSync(path.join(dir, hand.src), 'utf8');
  const pos = hand.mount.pos ? ` pos="${hand.mount.pos.join(' ')}"` : '';
  xml = once(xml, /<worldbody>/, `<worldbody>\n<body name="studio_mount"${pos} quat="${hand.mount.quat.join(' ')}">`, '<worldbody>');
  xml = once(xml, /<\/worldbody>/, '</body>\n</worldbody>', '</worldbody>');
  return {
    dir, xml, chains, prosthesis: { ...hand.prosthesis, motors, grips }, from: `${hand.dir}/${hand.src}`,
    change: 'stood upright in a mount body; one motor per actuator, the joints of a coupled finger sharing its tendon equally',
  };
}
