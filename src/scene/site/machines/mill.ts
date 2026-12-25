/** Draws the CNC mill: its housing, what is inside, and doors, table, head and tools as they move. */
import * as THREE from 'three';
import { DOOR, PANEL, WALL, cutOf, doorsOf } from '../../../core/site/machines/cnc/front';
import { wasCutting } from '../../../core/site/machines/cnc/program';
import { IDLE, RETREAT, type Tended } from '../../../core/site/machines/cnc/tended';
import { type MillSet, axesOf, jawOf, programOf, sizeOf } from '../../../core/site/machines/mill';
import { LIFT, PART, TOOLS } from '../../../core/site/machines/mill/milling';
import { type MillSize, VICE, WHEEL } from '../../../core/site/machines/mill/size';
import type { Draw, Drawing } from '../drawing';
import { merged, moving } from '../shapes';
import { type Leaf, door, pane } from './cnc/door';
import { fused } from './cnc/fused';
import { panel, screen } from './cnc/panel';
import { spray } from './cnc/spray';
import { post, stackLight } from './cnc/stack-light';
import { behind, COLUMN } from './mill/behind';
import { chain } from './mill/chain';
import { CHAIN, NOZZLES, TURNS, head } from './mill/head';
import { housing, sidePanes } from './mill/housing';
import { WAYS, inside } from './mill/inside';
import { onScreen } from './mill/on-screen';
import { stock } from './mill/stock';
import { jaw, saddle, table } from './mill/table';
import { tool } from './mill/tools';
import { carriage, rail, turnFor, wheel } from './mill/wheel';

/** Turns a second, as the eye sees them: the real thousands would only flicker. */
const SPIN = 13.7;

export const drawMill: Draw<MillSet, Tended> = (it) => {
  const group = new THREE.Group(), seeThrough = new THREE.Group(), s = sizeOf(it), size = it.set.size, program = programOf(it);
  const part = (name: string, build: (g: THREE.Group) => void): THREE.Mesh => {
    const o = fused(`mill ${size} ${name}`, build);
    group.add(o);
    return o;
  };
  const right = cutOf(s)[1] + PANEL.beside, lamp = [s.front - 0.16, s.width / 2 - 0.13, s.top] as const, wall = s.back + WALL, gauge = s.nose - LIFT;
  const desk = { x: s.front + PANEL.ahead, y: right + PANEL.wide / 2, z: PANEL.up, deep: PANEL.deep, wide: PANEL.wide, high: PANEL.high };
  const hub = (near: number) => s.axis - WHEEL.r - (1 - near) * WHEEL.slides;
  part('still', (g) => {
    housing(g, s);
    inside(g, s);
    behind(g, s);
    panel(g, desk, [s.front, desk.y + 0.1, s.top - 0.055]);
    post(g, ...lamp);
    rail(g, wall + 0.004, hub(0) - 0.25, s.axis - WAYS - 0.014, gauge);
  });
  group.add(screen(desk, onScreen(program)));
  const light = stackLight(...lamp);
  group.add(...light.lamps);

  const shut = doorsOf(s, 0), doors = shut.map(([from, to], i) => {
    const leaf = leafOf(s, to - from, i ? -1 : 1, shut.length > 1), glass = moving(new THREE.Group());
    pane(glass, leaf);
    seeThrough.add(glass);
    return [part(`door ${i}`, (g) => door(g, leaf)), glass];
  });
  sidePanes(seeThrough, s);

  const slides = part('saddle', (g) => saddle(g, s)), bed = part('table', (g) => table(g, s)), clamp = part('jaw', (g) => jaw(g, 1));
  const nose = part('head', (g) => head(g, s.cover, s.spindle - wall)), left = stock(program);
  const cables = chain(s.back - COLUMN.deep + 0.1, COLUMN.top + 0.03, s.spindle + CHAIN.x, s.nose + s.cover, s.axis + CHAIN.y);
  const carrier = part('carriage', (g) => carriage(g, s.spindle - wall - 0.016)), round = part('wheel', wheel), tools = TOOLS.map((_, i) => part(`tool ${i}`, (g) => tool(g, i)));
  slides.position.set(0, s.axis, s.table.z);
  const flying = spray(NOZZLES, TURNS), tip = new THREE.Vector3();
  group.add(cables.mesh, left.mesh);
  seeThrough.add(...flying.meshes);

  const drawing: Drawing<Tended> = {
    group,
    seeThrough: merged(seeThrough),
    pose(m, time) {
      const a = axesOf(it, m), y = hub(a.near), { used } = WHEEL, pocket = used[a.from] + (used[a.to] - used[a.from]) * a.turned, turn = turnFor(pocket);
      doorsOf(s, m.door).forEach(([from, to], i) => doors[i].forEach((o) => (o.position.y = (from + to) / 2)));
      slides.position.x = a.x;
      bed.position.set(a.x, a.y, s.table.z);
      clamp.position.set(a.x + jawOf(m), a.y, s.table.z);
      nose.position.set(s.spindle, s.axis, a.nose);
      cables.hang(a.nose + s.cover);
      carrier.position.set(s.spindle, y, gauge);
      round.position.set(s.spindle, y, gauge);
      round.rotation.z = turn;
      tools.forEach((o, i) => {
        const at = turn + (used[i] * 2 * Math.PI) / WHEEL.pockets;
        if (i === a.tool) o.position.set(s.spindle, s.axis, a.nose);
        else o.position.set(s.spindle + WHEEL.r * Math.cos(at), y + WHEEL.r * Math.sin(at), gauge);
        o.rotation.z = i === a.tool ? (a.turns ? -2 * Math.PI * ((time * SPIN) % 1) : 0) : at;
      });
      left.mesh.visible = m.has === 'begun';
      left.mesh.position.set(a.x, a.y, s.table.z + VICE.rest);
      if (left.mesh.visible) left.cut(m.line);
      // Out of a pocket or a hole everything comes at its upper edge.
      const inPart = Math.abs(s.spindle - a.x) < PART.outline.w && Math.abs(s.axis - a.y) < PART.outline.l, edge = inPart ? s.table.z + VICE.rest + PART.top : 0;
      const { r, long } = TOOLS[Math.max(0, a.tool)], since = m.back === 0 ? 0 : m.at === 'stops' ? m.back * RETREAT : Infinity;
      flying.show(time, {
        tip: tip.set(s.spindle, s.axis, Math.max(edge, a.nose - long)), r, nose: nose.position, floor: s.table.z,
        cut: (ago) => (m.at === 'works' || m.at === 'stops') && m.line > 0 && ago >= since && wasCutting(program, m.line, ago - since),
      });
      light.show(m.at === 'works' || m.at === 'shuts' ? 0 : m.held ? 2 : 1);
    },
  };
  drawing.pose!(IDLE, 0);
  return drawing;
};

/** The leaf that closes by its right end (1) or its left; where two meet, their edges are thin. */
function leafOf({ front, sill, lintel }: MillSize, wide: number, closes: 1 | -1, meets: boolean): Leaf {
  const y = wide / 2, edge = 0.07, thin = meets ? 0.042 : edge, z = [sill + 0.02, lintel + 0.035] as const, [from, to] = closes > 0 ? [edge, thin] : [thin, edge];
  return {
    x: front - DOOR.behind - DOOR.thick, thick: DOOR.thick, y: [-y, y], z, pane: [[from - y, y - to], [z[0] + edge, z[1] - edge]],
    handle: { y: closes * (y - (meets ? 0.021 : DOOR.lap + DOOR.stays / 2)), z: [1.02, 1.42] },
  };
}
