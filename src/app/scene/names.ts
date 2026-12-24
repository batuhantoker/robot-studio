/** What each robot on the stage is called: its title, numbered when the same robot stands there again. */
import { contactText } from '../../core/collision/hull';
import type { LibraryEntry, SceneRobot, Stop } from '../state/types';

export function stageNames(scene: SceneRobot[], library: LibraryEntry[]): Map<string, string> {
  const seen = new Map<string, number>();
  return new Map(scene.map((r) => {
    const title = library.find((e) => e.id === r.entryId)?.title ?? r.entryId;
    const n = (seen.get(title) ?? 0) + 1;
    seen.set(title, n);
    return [r.key, n > 1 ? `${title} (${n})` : title];
  }));
}

/** "UR5e · hand ↔ Panda · elbow"; what the robot `known` did to itself needs no name. */
export function stopText({ robots: [one, other], contact }: Stop, names: Map<string, string>, known?: string): string {
  const name = (key: string) => names.get(key) ?? key;
  if (other) return `${name(one)} · ${contact.a} ↔ ${name(other)} · ${contact.b}`;
  return one === known ? contactText(contact) : `${name(one)} · ${contactText(contact)}`;
}
