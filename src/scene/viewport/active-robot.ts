/** The robot in control: held at the stage's origin, standing on the floor or carried, with its overlays and contact patches. */
import * as THREE from 'three';
import type { RobotBase } from '../../app/state/types';
import type { Assembly } from '../../cad/assembly/types';
import { type Solid, solidBox } from '../../cad/common/lowest';
import { type Transform, matToQuat } from '../../core/math/linear/transform';
import { GroundContactOverlay } from '../overlays/contact/overlay';
import type { Stance } from '../stage/scenery/setting';
import { type Grounding, groundRobot } from './floor-lift';
import { Stand } from './stand';

/** Put a carrier at a body pose; null takes it back to rest. */
export function carry(carrier: THREE.Object3D, pose: Transform | null): void {
  const [w, x, y, z] = pose ? matToQuat(pose.R) : [1, 0, 0, 0];
  carrier.position.set(...(pose?.p ?? [0, 0, 0]));
  carrier.quaternion.set(x, y, z, w);
}

export class ActiveRobot {
  private assembly: Assembly | null = null;
  readonly holder = new THREE.Group();
  /** Inside the holder: the robot and its overlays, moved by a body pose. */
  readonly carrier = new THREE.Group();
  private carried = false;
  /** The stage's floor is the active robot's own, a settled one's lowest point at home. */
  floorZ = 0;
  private scale = 0.5;
  private grounding: Grounding = 'bolted';
  /** As the robot describes it: `hand` in its own frame, turned into height above the floor once it is grounded. */
  private stance: Stance | undefined;
  readonly contacts = new GroundContactOverlay();
  readonly stand = new Stand();
  /** The active robot is being dragged, which `drag` starts and `drop` ends. */
  dragging = false;

  constructor(overlay: THREE.Object3D) {
    // Overlays ride with the robot so markers stay on it when a floating base settles.
    this.carrier.add(overlay);
    // On the floor, not on the robot: a body pose must not take the contact patches with it.
    this.holder.add(this.carrier, this.contacts.group, this.stand.group);
  }

  get root(): THREE.Object3D | null {
    return this.assembly?.root ?? null;
  }

  take(assembly: Assembly, grounding: Grounding, stance?: Stance): void {
    this.grounding = grounding;
    this.stance = stance;
    if (this.assembly) this.carrier.remove(this.assembly.root);
    this.assembly = assembly;
    // A pose the last robot was carried in is not this one's.
    this.setBodyPose(null);
    this.carrier.add(assembly.root);
    this.restand();
  }

  /** Its floor may have come to be lower, or higher: it is on another stand. */
  restand(): void {
    if (!this.assembly) return;
    this.floorZ = this.assembly.floorZ;
    this.stand.fit(this.assembly);
  }

  /** Hold the active robot's frame at `pose` on its placement, in place of settling it; null hands it back to its grounding. */
  setBodyPose(pose: Transform | null): void {
    this.carried = !!pose;
    carry(this.carrier, pose);
  }

  /** Draw it at `local` (in its own frame) while it is dragged. */
  drag(local: RobotBase): void {
    this.holder.position.x = local.x;
    this.holder.position.y = local.y;
    this.holder.rotation.z = local.yaw;
    this.dragging = true;
  }

  drop(): void {
    this.holder.position.x = this.holder.position.y = this.holder.rotation.z = 0;
    this.dragging = false;
  }

  /** Stand the active robot on the floor as it is posed now, which each frame does before it is drawn. */
  settle(explode: number): Solid[] {
    return this.assembly ? groundRobot(this.holder, this.assembly.root, this.floorZ, this.standing(explode), explode > 0.001) : [];
  }

  /** An exploded robot is a teardown, not a stance: it rises clear of the floor as usual. */
  private standing(explode: number): Grounding {
    return this.carried && explode <= 0.001 ? 'carried' : this.grounding;
  }

  /** Its bounding sphere as it stands now, which also sets how large its contact patches are drawn. */
  measure(): THREE.Sphere | null {
    if (!this.assembly) return null;
    this.holder.updateMatrixWorld(true);
    const sphere = solidBox(this.assembly.root).getBoundingSphere(new THREE.Sphere());
    this.scale = sphere.radius;
    return sphere;
  }

  /** How it meets its setting, standing as it does now. */
  groundedStance(): Stance | undefined {
    return this.stance && { ...this.stance, hand: this.stance.hand + this.holder.position.z - this.floorZ };
  }

  /** Mark where it touches the floor. The solids were measured with the holder at rest, the frame the overlay lives in. */
  markContacts(solids: Solid[]): void {
    this.contacts.update(solids, this.floorZ - this.holder.position.z, this.scale);
  }

  /** Bounding radius of the assembly as currently posed. */
  radius(): number {
    if (!this.assembly) return 0.5;
    return solidBox(this.assembly.root).getBoundingSphere(new THREE.Sphere()).radius || 0.5;
  }
}
