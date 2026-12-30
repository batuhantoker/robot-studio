/** Finds what can be added by its name, its group, and other words people may use for it. */
import type { Kind } from '../../../core/site/kind';

const ALSO: Record<string, string> = {
  belt: 'conveyor', rollers: 'conveyor', curve: 'bend corner conveyor', slope: 'ramp incline conveyor', merge: 'junction conveyor', split: 'sort divert conveyor',
  infeed: 'start source goods', outfeed: 'end exit goods',
  station: 'car vehicle automotive assembly line cell body skid', linestart: 'car vehicle automotive assembly body source', lineend: 'car vehicle automotive assembly exit', tunnel: 'car vehicle automotive primer oven dryer light check', booth: 'car vehicle automotive spray room', hangers: 'panel monorail hanger car vehicle automotive door bonnet hood tailgate roof',
  mill: 'machine milling', lathe: 'machine turning cnc', press: 'machine punch', sealer: 'tape packing machine', inspection: 'camera check quality', gluer: 'adhesive sealant dispenser pump barrel windshield glass bead',
  operator: 'worker person', carrier: 'worker person porter', passer: 'person visitor', truck: 'forklift agv amr vehicle jack robot',
  bench: 'table desk', rack: 'warehouse storage', shelf: 'bins storage shelves', pallet: 'stack skid', trolley: 'cart', cabinet: 'cupboard tools',
  hall: 'hangar building wall room', gate: 'door', dock: 'lorry truck gate door bay ramp trailer', column: 'pillar post', lane: 'walkway path zebra', area: 'zone floor', fence: 'cage guard', curtain: 'sensor barrier',
  bollard: 'post', rail: 'barrier', sign: 'warning exit helmet',
};

const wordsOf = (text: string): string[] => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Whether every word of the query begins one of the thing's own; "belts" finds a belt. */
export function found(query: string, { id, label }: Pick<Kind, 'id' | 'label'>, group: string): boolean {
  const own = wordsOf(`${label} ${group} ${ALSO[id] ?? ''}`);
  return wordsOf(query).every((q) => [q, q.replace(/^(.{3,}?)e?s$/, '$1')].some((w) => own.some((o) => o.startsWith(w))));
}
