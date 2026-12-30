/** Finds what can be added by its name, its group, and other words people may use for it. */
import type { Kind } from '../../../core/site/kind';
import { products } from '../../../core/site/products/all';

const ALSO: Record<string, string> = {
  belt: 'conveyor', rollers: 'conveyor', curve: 'bend corner conveyor', slope: 'ramp incline conveyor', merge: 'junction conveyor', split: 'sort divert conveyor',
  infeed: 'start source goods', outfeed: 'end exit goods',
  station: 'vehicle automotive assembly line cell body skid', linestart: 'vehicle automotive assembly body source', lineend: 'vehicle automotive assembly exit', tunnel: 'vehicle automotive primer oven dryer light check test', booth: 'vehicle automotive spray room', hangers: 'panel monorail hanger vehicle automotive bonnet',
  mill: 'machine milling', lathe: 'machine turning cnc', press: 'machine punch', sealer: 'tape packing machine', inspection: 'camera check quality', gluer: 'adhesive sealant dispenser pump barrel windshield glass bead',
  operator: 'worker person', carrier: 'worker person porter', passer: 'person visitor', truck: 'forklift agv amr vehicle jack robot',
  bench: 'table desk', rack: 'warehouse storage', shelf: 'bins storage shelves', pallet: 'stack skid', trolley: 'cart', cabinet: 'cupboard tools',
  hall: 'hangar building wall room', gate: 'door', dock: 'lorry truck gate door bay ramp trailer', column: 'pillar post', lane: 'walkway path zebra', area: 'zone floor', fence: 'cage guard', curtain: 'sensor barrier',
  bollard: 'post', rail: 'barrier', sign: 'warning exit helmet',
};

const wordsOf = (text: string): string[] => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** What lines can build, and for a conveyor that brings parts of that also those. */
const built = ({ brings, fields }: Partial<Kind>): string =>
  (fields && 'product' in fields ? products().flatMap((p) => [p.label, ...(brings ? p.pieces.map((part) => p.parts[part].label) : [])]).join(' ') : '');

/** Whether every word of the query begins one of the thing's own; "belts" finds a belt. */
export function found(query: string, kind: Pick<Kind, 'id' | 'label'> & Partial<Kind>, group: string): boolean {
  const { id, label } = kind, own = wordsOf(`${label} ${group} ${ALSO[id] ?? ''} ${built(kind)}`);
  return wordsOf(query).every((q) => [q, q.replace(/^(.{3,}?)e?s$/, '$1')].some((w) => own.some((o) => o.startsWith(w))));
}
