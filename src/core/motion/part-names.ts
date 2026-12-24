/** What a robot's parts are called: the side a limb's name tells, and a label for each part of a body. */
import { ROTOR_NAME, surfaceLabel } from '../flight/airframe';
import { type Vec3, dot } from '../math/linear/vec';
import type { BodyPart, PartKind, Side } from './body';

export function nameSide(name: string): Side | null {
  if (/left/i.test(name) || /(^|_)l(_|$)/i.test(name)) return 'left';
  if (/right/i.test(name) || /(^|_)r(_|$)/i.test(name)) return 'right';
  return null;
}

export const pretty = (name: string) => {
  const all = name.replace(/([a-z])([A-Z])/g, '$1 $2').split(/[_\s./-]+/).filter(Boolean);
  const words = all.filter((w) => !/^(link|frame|joint|tip)$/i.test(w));
  const s = (words.some((w) => /[a-z]/i.test(w)) ? words : all).join(' ').toLowerCase();
  return s ? s[0].toUpperCase() + s.slice(1) : name;
};

/** "Left aileron", "Upper rotor", "Landing leg 2": what an aircraft's limb is, where its name says. */
const aircraftPart = (name: string) => {
  const leg = /leg[\s_-]*0*(\d+)/i.exec(name);
  if (ROTOR_NAME.test(name)) return /top|upper/i.test(name) ? 'Upper rotor' : /bottom|lower/i.test(name) ? 'Lower rotor' : null;
  return surfaceLabel(name, nameSide(name)) ?? (leg ? `Landing leg ${leg[1]}` : null);
};

/** Writes each part's label: "Left arm", "Hind right leg", "Rotor 2". */
export function labelParts(parts: BodyPart[], names: string[], forward: Vec3, category: string): void {
  for (const kind of ['leg', 'arm', 'head', 'wheel', 'other'] as PartKind[]) {
    const same = parts.filter((p) => p.kind === kind);
    const along = (p: BodyPart) => dot(p.role.tip, forward);
    for (const p of same) {
      const side = p.side === 'centre' ? '' : p.side;
      const peers = same.filter((o) => o.side === p.side).sort((a, b) => along(b) - along(a));
      const rank = peers.length > 1 ? (peers.length === 2 ? ['front', 'rear'] : ['front', 'middle', 'rear'])[Math.min(peers.indexOf(p), 2)] : '';
      const where = kind === 'leg' && rank === 'rear' ? 'hind' : rank;
      const noun = kind === 'wheel' && category === 'aerial' ? (/propeller/i.test(names[p.limb]) ? 'propeller' : 'rotor') : kind === 'head' && side ? 'sensor' : kind;
      const base = kind === 'other' ? (category === 'aerial' ? aircraftPart(names[p.limb]) : null) ?? pretty(names[p.limb]) : [where, side, noun].filter(Boolean).join(' ');
      p.label = base[0].toUpperCase() + base.slice(1);
    }
    if (same.length === 1 && kind === 'arm' && same[0].side === 'centre') same[0].label = 'Arm';
  }
  const seen = new Map<string, number>();
  for (const p of parts) {
    const n = (seen.get(p.label) ?? 0) + 1;
    seen.set(p.label, n);
    if (n > 1) p.label = `${p.label} ${n}`;
  }
}
