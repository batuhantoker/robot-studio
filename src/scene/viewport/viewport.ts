/** Owns the stage, the active robot's assembly and the other robots on the stage; applies teardown state and renders. */
import * as THREE from 'three';
import { sceneRadius } from '../../app/stage/frame';
import type { RobotBase } from '../../app/state/types';
import type { Assembly } from '../../cad/assembly/types';
import type { Solid } from '../../cad/common/lowest';
import type { Transform } from '../../core/math/linear/transform';
import type { Vec3 } from '../../core/math/linear/vec';
import { Aim } from '../site/aim';
import type { SiteView } from '../site/view';
import type { PropShelf } from '../stage/environment';
import { createStudio } from '../stage/lights';
import { type Stage, createStage } from '../stage/renderer';
import type { Stance } from '../stage/scenery/setting';
import type { Surroundings } from '../stage/surroundings';
import type { Cutaway } from '../teardown/cutaway';
import type { SectionAxis } from '../teardown/section';
import { Teardown, type TeardownView } from '../teardown/teardown';
import { ActiveRobot } from './active-robot';
import { Bystanders } from './bystanders';
import type { Grounding } from './floor-lift';
import { Framing } from './framing';
import { RenderLoop } from './render-loop';
import { Robots } from './robots';
import { SiteCamera } from './site/camera';
import { World } from './world';

export class Viewport {
  readonly stage: Stage;
  private readonly studio = createStudio();
  readonly overlay = new THREE.Group();
  private readonly active = new ActiveRobot(this.overlay);
  /** The placement the active robot's holder carries. */
  activeKey = 'main';
  private readonly others = new Bystanders(this.active);
  readonly bystanders = this.others.group;
  private readonly teardown = new Teardown();
  /** Hidden while ambient occlusion samples the scene. */
  readonly aoHidden: THREE.Object3D[] = [this.overlay, ...this.studio.aoHidden];
  private readonly world: World;
  private readonly robots: Robots;
  private readonly framing: Framing;
  private readonly loop: RenderLoop;
  /** The user's own stage as it is drawn, and where the canvas meets it. */
  readonly site: SiteView = this.studio.site;
  readonly aim: Aim;
  readonly siteCamera: SiteCamera;

  constructor(host: HTMLElement) {
    const began = performance.now();
    this.stage = createStage(host);
    this.world = new World(this.stage, this.studio, this.bystanders, this.aoHidden, this.active);
    this.robots = new Robots(this.stage, this.world, this.active, this.others, () => this.activeKey);
    this.aim = new Aim(this.stage, this.site.group);
    const company = { robots: this.robotBodies, room: () => this.framing.room() };
    this.siteCamera = new SiteCamera(this.stage, this.site, this.aim, company, () => this.site.visible && !this.world.flying);
    this.framing = new Framing(this.stage, this.active, this.siteCamera, this.site.hides);
    this.aoHidden.push(this.active.contacts.group);
    this.stage.root.add(this.active.holder, this.bystanders);
    this.stage.scene.add(this.teardown.sectionLayer);
    this.aoHidden.push(this.teardown.sectionLayer);
    this.loop = new RenderLoop(this.stage, {
      advance: (dt) => this.advance(dt),
      applyInset: (dt) => this.framing.applyInset(dt),
      look: () => this.siteCamera.look(),
      transparentView: () => this.teardown.transparentView(),
      setShadowSize: (size) => this.studio.setShadowSize(size),
    }, this.aoHidden, began);
  }

  // Handed on as they come: each is described on the part that does it.
  onFrame = (fn: (dt: number) => void): void => this.loop.onFrame(fn);
  beginOffline = (width: number, height: number): void => this.loop.beginOffline(width, height);
  stepOffline = (dt: number, prepare?: () => void): void => this.loop.stepOffline(dt, prepare);
  endOffline = (): void => this.loop.endOffline();
  setWorldShift = (x: number, y: number, yaw: number): void => this.world.setShift(x, y, yaw);
  setBodyPose = (pose: Transform | null): void => this.active.setBodyPose(pose);
  radius = (): number => this.active.radius();
  restand = (): unknown => (this.world.onFloor(() => this.active.restand()), this.refitStage());
  addBystander = (key: string, assembly: Assembly, grounding: Grounding, base: RobotBase): void => this.others.add(key, assembly, grounding, base);
  placeBystander = (key: string, base: RobotBase): void => this.others.place(key, base);
  settleBystander = (key: string, body: Transform | null): void => this.others.settle(key, body);
  removeBystander = (key: string): void => this.others.remove(key);
  bystanderKeys = (): string[] => this.others.keys();
  placeOf = (key: string): Transform | null => this.robots.placeOf(key);
  robotRoot = (key: string): THREE.Object3D | null => this.robots.robotRoot(key);
  robotBodies = (): THREE.Object3D[] => this.robots.robotBodies();
  ray = (x: number, y: number): THREE.Raycaster => this.robots.ray(x, y);
  robotHit = (x: number, y: number): { key: string; d: number } | null => this.robots.robotHit(x, y);
  pick = (x: number, y: number): string | null => this.robots.pick(x, y);
  frameAll = (): void => this.framing.frameAll(this.robotBodies());
  fitBox = (box: THREE.Box3): void => this.framing.fitBox(box);
  backOff = (): void => this.framing.backOff();
  keepInView = (check: THREE.Vector3[], frame?: THREE.Vector3[]): void => this.framing.keepInView(check, frame);
  keepPlacedInView = (points: Vec3[]): void => this.framing.keepPlacedInView(points);
  setInsets = (bottom: number, left: number): void => this.framing.setInsets(bottom, left);
  setPanelInset = (right: number): void => this.framing.setPanelInset(right);
  sectionAxis = (): SectionAxis => this.teardown.sectionAxis();
  flash = (o: THREE.Object3D): void => this.teardown.flash(o);
  supportBelow = (x: number, y: number, z: number): number => this.studio.supportBelow(x, y, z);
  props = (): PropShelf => this.studio.props;
  sceneryHit = (ray: THREE.Ray): { point: THREE.Vector3; top: boolean } | null => this.studio.sceneryHit(ray);

  setSurroundings(s: Surroundings): void {
    this.world.setSurroundings(s);
    this.siteCamera.step(0);
  }

  /** Remember the view; the function returned brings it back, whichever robot is in control by then. */
  keepView(): () => void {
    this.siteCamera.settle();
    return this.world.keepView();
  }

  get canvas(): HTMLCanvasElement {
    return this.stage.renderer.domElement;
  }

  /** The active robot's placement on the stage. */
  get placement(): RobotBase {
    return this.world.placement;
  }

  /** Make `base` the active robot's placement; the camera moves with the frame so the view holds still. */
  setAnchor(base: RobotBase): void {
    this.world.setAnchor(base);
    this.active.drop();
    this.showContacts();
  }

  /** Draw the active robot at `local` (in its own frame) while it is dragged; setAnchor ends the preview. */
  previewActive(local: RobotBase): void {
    this.active.drag(local);
    this.showContacts();
  }

  /** Swap the studio set (lights, floor, backdrop, setting, other robots) for a flight world; null brings it back. */
  setFlight(world: THREE.Object3D | null): void {
    this.world.setFlight(world);
    this.siteCamera.step(0);
    this.showContacts();
  }

  /** Off in a drag, where patches measured in world xy and drawn in the holder would move twice, and in section, where they'd show through the cut. */
  private showContacts(): void {
    this.active.contacts.group.visible = !this.active.dragging && this.teardown.view.cut !== 'section' && !this.world.flying;
  }

  setAssembly(assembly: Assembly, grounding: Grounding = 'bolted', stance?: Stance): void {
    this.world.onFloor(() => this.active.take(assembly, grounding, stance));
    this.framing.reset();
    this.teardown.take(assembly, this.active.carrier);
    this.applyView(this.teardown.view, true);
    this.standAll();
  }

  /** `force` re-applies materials even when cut, isolate and look are unchanged (a new robot, a flash undone). */
  applyView(view: TeardownView, force = false): void {
    this.others.setLook(view.look);
    if (view.explode > 0.001 && this.teardown.view.explode <= 0.001) this.framing.rememberClosed();
    this.teardown.apply(view, force);
    this.showContacts();
  }

  /** Stand the active robot on the floor as it is posed now, which each frame does before it is drawn. */
  settleActive(): Solid[] {
    return this.active.settle(this.teardown.view.explode);
  }

  private standAll(): void {
    this.settleActive();
    this.others.standAll();
  }

  /** Ground the robots and size the floor, light and setting to the whole stage; returns the active robot's sphere. */
  refitStage(): THREE.Sphere | null {
    if (this.active.root) this.standAll();
    const sphere = this.active.measure();
    if (sphere) this.studio.fit(sceneRadius(sphere.radius, this.others.circles()), this.active.floorZ, this.active.groundedStance());
    return sphere;
  }

  /** Frame the camera on the assembly as currently posed. */
  fit(): void {
    const sphere = this.refitStage();
    if (sphere) this.framing.fit(sphere);
  }

  private advance(dt: number): Cutaway | null {
    this.siteCamera.step(dt);
    this.studio.update(dt, this.siteCamera.working);
    if (this.active.root) {
      this.active.markContacts(this.settleActive());
      this.framing.fitOpened(this.teardown.view.explode);
    }
    return this.teardown.cut(this.active.holder, this.active.carrier, this.stage.camera);
  }
}
