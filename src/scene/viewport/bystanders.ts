/** The robots on the stage that aren't driven, each standing at its stage base, solid and closed. */
import * as THREE from 'three';
import type { RobotBase } from '../../app/state/types';
import { type Assembly, moduleOf } from '../../cad/assembly/types';
import { solidBox } from '../../cad/common/lowest';
import type { Transform } from '../../core/math/linear/transform';
import type { Look } from '../look/types';
import { Cutaway } from '../teardown/cutaway';
import { explodeParts } from '../teardown/explode';
import { carry } from './active-robot';
import { type Grounding, groundBystander } from './floor-lift';
import { Stand } from './stand';
import { Whole } from './whole/whole';

/** Held as the active robot is: the holder carries its placement, the carrier inside it a body pose. */
interface Bystander {
  holder: THREE.Group;
  carrier: THREE.Group;
  carried: boolean;
  assembly: Assembly;
  cutaway: Cutaway;
  /** What is drawn of it, in place of the model that the carrier holds. */
  whole: Whole;
  grounding: Grounding;
  stand: Stand;
}

export class Bystanders {
  /** Each robot at its stage base; the group undoes the world shift as the setting does. */
  readonly group = new THREE.Group();
  private readonly others = new Map<string, Bystander>();
  private look: Look = 'studio';

  /** `active` is the robot in control, whose floor is the stage's. */
  constructor(private readonly active: { readonly floorZ: number }) {}

  /** Stand a posed robot that isn't driven at its stage base. */
  add(key: string, assembly: Assembly, grounding: Grounding, base: RobotBase): void {
    this.remove(key);
    const holder = new THREE.Group(), carrier = new THREE.Group(), stand = new Stand();
    carrier.add(assembly.root);
    explodeParts(assembly.root, 0, null, moduleOf);
    const cutaway = new Cutaway(assembly.root, assembly.kind);
    cutaway.apply('solid', null, this.look);
    const whole = new Whole(assembly.root);
    carrier.visible = false;
    holder.add(carrier, stand.group, whole);
    this.group.add(holder);
    this.others.set(key, { holder, carrier, carried: false, assembly, cutaway, whole, grounding, stand });
    this.place(key, base);
  }

  place(key: string, base: RobotBase): void {
    const b = this.others.get(key);
    if (!b) return;
    b.holder.position.x = base.x;
    b.holder.position.y = base.y;
    b.holder.rotation.z = base.yaw;
    b.stand.fit(b.assembly);
    this.ground(b);
    b.holder.updateMatrixWorld(true);
  }

  /** A bystander has a new pose: hold its frame at `body` on its placement, else let it settle. */
  settle(key: string, body: Transform | null): void {
    const b = this.others.get(key);
    if (!b) return;
    b.carried = !!body;
    carry(b.carrier, body);
    this.ground(b);
  }

  remove(key: string): void {
    const b = this.others.get(key);
    if (!b) return;
    b.whole.dispose();
    b.cutaway.dispose();
    b.carrier.remove(b.assembly.root);
    this.group.remove(b.holder);
    this.others.delete(key);
  }

  keys(): string[] {
    return [...this.others.keys()];
  }

  get(key: string): Pick<Bystander, 'holder' | 'assembly'> | undefined {
    return this.others.get(key);
  }

  /** Each robot's model, and its stand, by its key. */
  models(): [string, THREE.Object3D][] {
    return [...this.others].flatMap(([key, b]): [string, THREE.Object3D][] => [[key, b.assembly.root], [key, b.stand.group]]);
  }

  /** The circle each one takes up on the floor, its height counted in. */
  circles(): { x: number; y: number; r: number }[] {
    return [...this.others.values()].map((b) => {
      const s = solidBox(b.assembly.root).getBoundingSphere(new THREE.Sphere());
      return { x: s.center.x, y: s.center.y, r: s.radius };
    });
  }

  setLook(look: Look): void {
    if (look === this.look) return;
    this.look = look;
    for (const b of this.others.values()) {
      b.cutaway.apply('solid', null, look);
      b.whole.dispose();
      b.holder.add(b.whole = new Whole(b.assembly.root));
    }
  }

  standAll(): void {
    for (const b of this.others.values()) this.ground(b);
  }

  private ground(b: Bystander): void {
    groundBystander(b.holder, b.assembly, this.active.floorZ, b.carried ? 'carried' : b.grounding);
  }
}
