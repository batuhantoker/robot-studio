// A hand's motors: the joints each one moves, a SoftHand's from the equalities in its model, and where they rest.
import { attr, modelJoints } from './mjcf-text.mjs';

export const motorJoints = (p) => p.motors.flatMap((m) => m.joints.map((j) => ({ ...j, lead: m.joints[0].joint, motor: m })));

// One motor for the whole hand: every equality that leads back to the synergy joint becomes a drive.
export function synergyMotors(hand, xml) {
  const { joint: motorJoint, label, home } = hand.synergy;
  const ranges = new Map(modelJoints(xml).map((j) => [j.name, j.range]));
  const links = new Map([...xml.matchAll(/<joint\b[^>]*\bjoint1="[^"]*"[^>]*>/g)].map(([tag]) => {
    // MuJoCo omits polycoef when it is the default, 0 1 0 0 0.
    const [offset, scale, ...rest] = (attr(tag, 'polycoef') ?? '0 1 0 0 0').trim().split(/\s+/).map(Number);
    if (rest.some((c) => c !== 0)) throw new Error(`prosthesis ${hand.id}: ${attr(tag, 'joint1')} follows a polynomial, not a line`);
    return [attr(tag, 'joint1'), { to: attr(tag, 'joint2'), offset, scale }];
  }));
  // A rolling joint's second hinge mimics the first, so follow each chain down to the motor.
  const resolve = (joint, seen = new Set()) => {
    const l = links.get(joint);
    if (!l || seen.has(joint)) throw new Error(`prosthesis ${hand.id}: ${[...seen, joint].join(' → ')} does not lead to ${motorJoint}`);
    if (l.to === motorJoint) return { offset: l.offset, scale: l.scale };
    const inner = resolve(l.to, new Set([...seen, joint]));
    return { offset: l.offset + l.scale * inner.offset, scale: l.scale * inner.scale };
  };
  const drives = [...links.keys()].map((joint) => ({ joint, ...resolve(joint) }));
  const range = ranges.get(motorJoint);
  // The motor reads back from the strongest drive that never reaches its stop before the motor does.
  const free = (d) => {
    const [lo, hi] = ranges.get(d.joint);
    const end = d.offset + d.scale * range[1];
    return d.scale !== 0 && end >= lo - 1e-6 && end <= hi + 1e-6;
  };
  const lead = drives.filter(free).sort((a, b) => Math.abs(b.scale) - Math.abs(a.scale))[0];
  if (!lead) throw new Error(`prosthesis ${hand.id}: no drive can report the motor position`);
  const motors = [{ name: 'synergy', label, unit: 'fraction', range, home, hint: hand.synergy.hint, joints: [lead, ...drives.filter((d) => d !== lead)] }];
  if (hand.secondSynergy) motors.push(secondSynergy(hand, drives, lead));
  return { ...hand.prosthesis, motors, motorJoint };
}

// The friction-driven second synergy: the same joints, each moved in proportion to its first-synergy share and
// signed per finger, so one side of the hand closes while the other opens (see the catalog for the source).
function secondSynergy(hand, drives, synergyLead) {
  const { gain, weights, ...motor } = hand.secondSynergy;
  const finger = new Map(hand.chains.flatMap((c) => c.joints.map((j) => [j, c.name])));
  const joints = drives
    .map((d) => ({ joint: d.joint, scale: d.scale * gain * (weights[finger.get(d.joint)] ?? 0), offset: 0 }))
    .filter((d) => d.scale !== 0);
  const lead = joints.filter((d) => d.joint !== synergyLead.joint).sort((a, b) => Math.abs(b.scale) - Math.abs(a.scale))[0];
  return { ...motor, unit: 'fraction', joints: [lead, ...joints.filter((d) => d !== lead)] };
}

// Every model joint at home: where its motors put it (a joint two motors move gets both shares), held to range.
export function homeValues(hand, prosthesis, joints) {
  const byJoint = new Map();
  for (const j of motorJoints(prosthesis)) byJoint.set(j.joint, [...(byJoint.get(j.joint) ?? []), j]);
  return joints.map(({ name, range }) => {
    if (name === prosthesis.motorJoint) return prosthesis.motors[0].home;
    if (hand.idle?.includes(name)) return range ? Math.min(Math.max(0, range[0]), range[1]) : 0;
    const shares = byJoint.get(name);
    if (!shares) throw new Error(`prosthesis ${hand.id}: joint ${name} has no motor`);
    const v = shares.reduce((s, j) => s + (j.offset ?? 0) + (j.scale ?? 1) * j.motor.home, 0);
    return range ? Math.min(Math.max(v, range[0]), range[1]) : v;
  });
}
