/** The bases, arms and tools a robot can be built from, as the builder lists them, and the partner a part gets first. */
import { fixedTool, ownTool } from '../../../cad/assembly/mjcf/own-tools';
import { capital, kg, sum } from '../../../core/build/checks/words';
import { type Part, type PartsInfo, changed, pairUp, whyNot } from '../../../core/build/choices';
import { ARM_IDS, BASE_IDS, armPart, basePart } from '../../../core/build/parts/table';
import type { RobotBuild } from '../../../core/build/recipe';
import { PURPOSES } from '../../../core/purpose/table';
import { armSuits, toolSuits } from '../../../core/purpose/work';
import { EFFECTOR_KINDS, EFFECTOR_LIST } from '../../../core/robot/effectors/kinds';
import type { EffectorKind } from '../../../core/robot/schema/types';
import { takesTool } from '../../robots/tools/fitted';
import type { Catalog } from '../catalog';
import { cadTitle, shortTitle } from '../entries';
import { toolWeight } from './tool-weight';

/** A part as a card shows it. The figures are empty where nobody states them. */
export interface PartCard {
  id: string;
  name: string;
  /** Who makes it, or what the tool is for. */
  detail: string;
  /** What it carries, lifts or weighs. */
  weight: string;
  /** Its deck, or its reach. */
  size: string;
  /** Its maker's page with the figures, and what they leave open. */
  source?: string;
  note?: string;
  /** For its drawing: what sort of robot it is, and how long the base is or how far the arm reaches (m). */
  tags: string[];
  extent: number;
}

export interface PartRow extends PartCard {
  /** Why it doesn't work with the other parts, in a few words. */
  why: string | null;
  /** It does what the robot is for; null where that makes no difference. */
  suits: boolean | null;
  patch: Partial<RobotBuild>;
  /** What a search looks in. */
  words: string;
}

/** Stands for the bare flange among the tools. */
export const NO_TOOL = 'none';

const stated = (v: number | null | undefined): string => (v == null ? '' : kg(v));
const cm = (m: number): number => Math.round(m * 100);

const robotIn = (catalog: Catalog | null, id: string) => catalog?.robots.find((r) => r.id === id);

export function partsInfo(catalog: Catalog | null): PartsInfo {
  const find = (id: string) => robotIn(catalog, id);
  return {
    name: (id) => (find(id) ? shortTitle(find(id)!) : id),
    maker: (id) => find(id)?.vendor ?? find(id)?.maker ?? '',
    tool: toolWeight,
    grips: (arm) => !!ownTool(arm) || takesTool(arm),
    takes: takesTool,
  };
}

function robotCard(id: string, catalog: Catalog | null): PartCard {
  const info = partsInfo(catalog), base = basePart(id), arm = armPart(id), rating = (base ?? arm)?.rating, [along, across] = base?.deck.size ?? [0, 0];
  return {
    id, name: info.name(id), detail: info.maker(id), weight: stated(rating?.payload), source: rating?.source, note: rating?.note,
    size: base ? `${cm(along)} × ${cm(across)} cm` : arm ? `${arm.foot.reach.toFixed(2)} m` : '',
    tags: robotIn(catalog, id)?.tags ?? [], extent: base ? base.deck.span[0] + base.deck.span[1] : arm?.foot.reach ?? 0,
  };
}

const plainCard = (id: string, name: string, detail: string, weight = ''): PartCard => ({ id, name, detail, weight, size: '', tags: [], extent: 0 });

function toolCard(arm: string, kind: EffectorKind | null): PartCard {
  if (!kind) return plainCard(NO_TOOL, 'No tool', 'The bare end of the arm');
  const { label, use } = EFFECTOR_KINDS[kind];
  return plainCard(kind, label, use, sum(toolWeight(arm, kind).kg));
}

/** What is at the end of an arm that takes none of the tools; null for one that does. */
export function keptTool(arm: string): PartCard | null {
  if (takesTool(arm)) return null;
  const own = ownTool(arm)?.name, name = own ?? fixedTool(arm);
  return { ...plainCard(NO_TOOL, name ? capital(name) : 'No tool', name ? 'Comes with the arm' : 'This arm takes none'), tags: own ? ['gripper'] : [] };
}

/** The three parts of a robot. */
export function partCards(b: RobotBuild, catalog: Catalog | null): Record<Part, PartCard> {
  return { base: robotCard(b.base, catalog), arm: robotCard(b.arm, catalog), tool: keptTool(b.arm) ?? toolCard(b.arm, b.tool) };
}

const known = (ids: string[], catalog: Catalog | null): string[] => ids.filter((id) => robotIn(catalog, id));

/** Every tool, those for the work of this robot first. */
function toolRows(b: RobotBuild, row: (card: PartCard, patch: Partial<RobotBuild>, more: string) => PartRow): PartRow[] {
  const kinds = EFFECTOR_LIST.map((e) => e.kind).filter((k) => k !== 'flange'), rows = [...kinds, null].map((k) => row(toolCard(b.arm, k), { tool: k }, k ? '' : 'flange'));
  const asked = b.purpose ? PURPOSES[b.purpose].tools : [], place = (r: PartRow) => (asked.indexOf(r.patch.tool ?? 'flange') + 1 || (r.suits ? 50 : 100));
  return rows.sort((a, z) => place(a) - place(z));
}

/** Every part that could take the place of one of this robot's: those for its work first, then those that work with the other parts, each lot in the order of the library. */
export function partRows(part: Part, b: RobotBuild, catalog: Catalog | null): PartRow[] {
  const info = partsInfo(catalog);
  const suits = (now: RobotBuild): boolean | null => (!b.purpose || part === 'base' ? null : part === 'tool' ? toolSuits(b.purpose, now.tool ?? 'flange') : armSuits(b.purpose, now.arm, info));
  const row = (card: PartCard, patch: Partial<RobotBuild>, more: string): PartRow => {
    const now = changed(b, patch);
    const why = whyNot(now, part, info), does = suits(now);
    return { ...card, patch, why, suits: does && (part === 'tool' || !why), words: `${card.name} ${card.detail} ${more}`.toLowerCase() };
  };
  if (part === 'tool') return toolRows(b, row);
  const rows = known(part === 'base' ? BASE_IDS : ARM_IDS, catalog).map((id) => {
    const r = robotIn(catalog, id)!, title = cadTitle(r);
    return { title, ...row(robotCard(id, catalog), part === 'base' ? { base: id } : { arm: id }, `${title} ${(r.tags ?? []).join(' ')}`) };
  });
  const lot = (r: PartRow) => (r.why ? 2 : Number(r.suits === false));
  return rows.sort((a, z) => lot(a) - lot(z) || a.title.localeCompare(z.title));
}

/** Rows that have every word of a search in them. */
export function searched(rows: PartRow[], query: string): PartRow[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((r) => words.every((w) => r.words.includes(w)));
}

/** Which of the two a library robot can be in a built one; null for neither. */
export const roleOf = (id: string): 'base' | 'arm' | null => (basePart(id) ? 'base' : armPart(id) ? 'arm' : null);

/** A robot made of this base or arm and the partner that suits it best. */
export const firstBuild = (id: string, catalog: Catalog | null): RobotBuild | null =>
  pairUp(id, known(roleOf(id) === 'base' ? ARM_IDS : BASE_IDS, catalog), partsInfo(catalog));

/** The robot to begin with, and the part to choose next: the partner of `id`, or the base when it is all still open. */
export function firstChoice(id: string | undefined, catalog: Catalog | null): { build: RobotBuild; open: Part } | null {
  const [usual = ''] = known(BASE_IDS, catalog), build = firstBuild(id ?? usual, catalog);
  return build && { build, open: !id ? 'base' : roleOf(id) === 'base' ? 'arm' : 'base' };
}
