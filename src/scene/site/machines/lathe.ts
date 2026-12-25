/** Draws the lathe: its housing, what is inside, and door, chuck, turret and bar as they move. */
import * as THREE from 'three';
import { IDLE, RETREAT, type Tended } from '../../../core/site/machines/cnc/tended';
import { wasCutting } from '../../../core/site/machines/cnc/program';
import { DESK, type LatheSet, axesOf, jawOf, programOf } from '../../../core/site/machines/lathe';
import { HELD, LATHE, doorAt, onSlope } from '../../../core/site/machines/lathe/size';
import { DRILL, SHAFT, TOOLS } from '../../../core/site/machines/lathe/turning';
import type { Draw, Drawing } from '../drawing';
import { merged, moving } from '../shapes';
import { pane } from './cnc/door';
import { fused } from './cnc/fused';
import { panel, screen } from './cnc/panel';
import { type Spin, spray } from './cnc/spray';
import { post, stackLight } from './cnc/stack-light';
import { base } from './lathe/base';
import { behind } from './lathe/behind';
import { JAWS, chuck, jaw } from './lathe/chuck';
import { conveyor } from './lathe/conveyor';
import { housing, leaf, wrapped } from './lathe/housing';
import { inside, sloped } from './lathe/inside';
import { onScreen } from './lathe/on-screen';
import { saddle, slide } from './lathe/slide';
import { stock } from './lathe/stock';
import { FACING, JETS, turret } from './lathe/turret';

/** The bar turns towards the upper side of the tool, and chips fall from there; seen from the turret its axis looks along y. */
const TURNS: Spin = { across: new THREE.Vector3(0, 0, 1), aside: new THREE.Vector3(1, 0, 0), axis: new THREE.Vector3(0, 1, 0), chips: [-Math.PI / 4 - 0.2, -Math.PI / 4 + 0.2] };
const Z = new THREE.Vector3(0, 0, 1);

export const drawLathe: Draw<LatheSet, Tended> = (it) => {
  const group = new THREE.Group(), seeThrough = new THREE.Group(), program = programOf(it);
  const part = (name: string, build: (g: THREE.Group) => void, into: THREE.Object3D = group): THREE.Mesh => {
    const o = fused(`lathe ${name}`, build);
    into.add(o);
    return o;
  };
  const lamp = [0.3, 1.06, 1.66] as const;
  part('still', (g) => {
    base(g);
    housing(g);
    inside(g);
    behind(g);
    panel(g, DESK, [LATHE.front - 0.004, DESK.y + 0.1, 1.7]);
    post(g, ...lamp);
  });
  if (it.set.conveyor) part('conveyor', conveyor);
  group.add(screen(DESK, onScreen(program)));
  const light = stackLight(...lamp);
  group.add(...light.lamps);

  const glass = moving(new THREE.Group()), door = part('door', wrapped);
  pane(glass, leaf());
  seeThrough.add(glass);

  const spindle = new THREE.Group(), { x, z } = LATHE.axis;
  spindle.position.set(x, LATHE.chuck.face, z);
  group.add(spindle);
  part('chuck', chuck, spindle);
  const jaws = JAWS.map(() => part('jaw', jaw, spindle));
  const disc = part('turret', turret), carrier = sloped(part('slide', slide)), under = sloped(part('saddle', saddle)), left = stock(program);
  left.mesh.position.set(HELD.x, HELD.y, HELD.z);
  left.mesh.rotation.x = HELD.roll!;
  group.add(left.mesh);
  const flying = spray(JETS, TURNS), tip = new THREE.Vector3();
  seeThrough.add(...flying.meshes);

  const drawing: Drawing<Tended> = {
    group,
    seeThrough: merged(seeThrough),
    pose(m, time) {
      const a = axesOf(it, m), at = onSlope(-a.off, 0), [from, to] = doorAt(m.door), gap = jawOf(m);
      door.position.y = glass.position.y = (from + to) / 2;
      spindle.rotation.set(-Math.PI / 2, 0, -2 * Math.PI * (a.spun % 1));
      jaws.forEach((o, i) => {
        o.rotation.z = JAWS[i];
        o.position.set(gap * Math.cos(JAWS[i]), gap * Math.sin(JAWS[i]), 0);
      });
      disc.position.set(at.x, a.y, at.z);
      disc.quaternion.setFromAxisAngle(Z, a.turned).premultiply(FACING);
      carrier.position.set(at.x, a.y, at.z);
      under.position.y = a.y;
      left.mesh.visible = m.has === 'begun';
      if (left.mesh.visible) left.cut(m.line);
      // Out of the bore everything comes at the end of the bar.
      const { out, ahead } = TOOLS[a.tool], end = a.tool === DRILL ? LATHE.chuck.face + SHAFT.top : -Infinity, since = m.back === 0 ? 0 : m.at === 'stops' ? m.back * RETREAT : Infinity;
      flying.show(time, {
        tip: tip.set(x, Math.max(end, a.y - ahead), z), r: Math.max(0.004, a.off - out), nose: disc.position, floor: LATHE.sill - 0.26,
        cut: (ago) => (m.at === 'works' || m.at === 'stops') && m.line > 0 && ago >= since && wasCutting(program, m.line, ago - since),
      });
      light.show(m.at === 'works' || m.at === 'shuts' ? 0 : m.held ? 2 : 1);
    },
  };
  drawing.pose!(IDLE, 0);
  return drawing;
};
