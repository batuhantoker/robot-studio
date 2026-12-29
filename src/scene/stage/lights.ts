/** Key light with soft shadows, sky fill and rim, tuned per backdrop, over a floor that fades into it, plus the setting around the robot. */
import * as THREE from 'three';
import { SiteView } from '../site/view';
import { createBackdrop, setGradient } from './backdrop';
import { createEnvironment } from './environment';
import type { Stance } from './scenery/setting';
import { createFloor } from './floor';
import { createGround } from './ground/ground';
import { type PropShelf, eitherShelf } from './props';
import { shareOut } from './shadows/map';
import { Sun } from './shadows/sun';
import { BACKDROPS, DEFAULT_SURROUNDINGS, type Surroundings } from './surroundings';

export interface Studio {
  group: THREE.Group;
  /** Objects ambient occlusion must skip. */
  aoHidden: THREE.Object3D[];
  fit(radius: number, floorZ: number, stance?: Stance): void;
  setShadowSize(size: number): void;
  apply(s: Surroundings, scene: THREE.Scene): void;
  /** Advances the setting's moving parts. `building`: the user works on the built stage now. */
  update(dt: number, building: boolean): void;
  /** Where the robot stands in the world (m, rad); the setting and floor pattern move the other way. */
  shift(x: number, y: number, yaw: number): void;
  /** Highest still scenery top at (x, y) at or below `z`, else the floor. */
  supportBelow(x: number, y: number, z: number): number;
  /** Where a ray first meets still scenery, and whether it is a top. */
  sceneryHit(ray: THREE.Ray): { point: THREE.Vector3; top: boolean } | null;
  /** The setting's loose objects. */
  props: PropShelf;
  /** The user's own stage, which stands in for a setting. */
  site: SiteView;
}

/** Room round what stands on a built stage for people and goods on the move, and how tall a robot may be (m). */
const ROOM = 1, TALL = 3.5;

export function createStudio(): Studio {
  const group = new THREE.Group();
  const hemi = new THREE.HemisphereLight('#ffffff', '#c9ccd2', 1.1);
  hemi.position.set(0, 0, 1);
  const key = new THREE.DirectionalLight('#ffffff', 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.0015;
  key.shadow.radius = 3;
  const rim = new THREE.DirectionalLight('#dfe7ff', 0.6);
  // Over a built stage the lights hang still, whichever way the robot in control faces.
  const sun = new Sun(), lamps = new THREE.Group();
  sun.position.set(-0.14, -1.13, 1.6);
  sun.shadow.mapSize.set(2048, 2048);
  lamps.add(sun, rim);
  const floor = createFloor(), ground = createGround();
  const backdrop = createBackdrop();
  const environment = createEnvironment();
  // The robot stays at the origin; a driven robot moves the world (setting and floor pattern) instead.
  const world = new THREE.Group();
  const site = new SiteView();
  world.add(environment.group, environment.seeThrough, site.group, site.seeThrough, ground.group);
  sun.shadow.stage = site.group;
  group.add(hemi, key, key.target, lamps, floor.group, backdrop.mesh, world);
  let fitted: { radius: number; floorZ: number; stance?: Stance } = { radius: 0.5, floorZ: 0 }, at = { x: 0, y: 0, yaw: 0 };

  const fit = (radius: number, floorZ: number, stance?: Stance) => {
    fitted = { radius, floorZ, stance };
    environment.fit(radius, floorZ, stance);
    site.group.position.z = site.seeThrough.position.z = ground.group.position.z = floorZ;
    site.shelf.size = radius;
    // A desk lifts the robot: the floor, and what lights it, sit lower by the desk's height.
    const bottom = floorZ - environment.drop;
    const r = Math.max(radius, 0.05) * 2.4, wide = environment.extent;
    floor.fit(radius, bottom, wide);
    // Off to one side of the default camera: a key from behind the lens flattens pale robots.
    key.position.set(-r * 0.14, -r * 1.13, r * 1.6 + floorZ);
    key.target.position.set(0, 0, bottom);
    rim.position.set(-r, r * 0.8, r * 0.9);
    // The work cell's conveyor runs past the robot's own shadow disc.
    const extent = Math.max(r, wide);
    const cam = key.shadow.camera;
    cam.left = cam.bottom = -extent;
    cam.right = cam.top = extent;
    cam.near = 0.01;
    cam.far = r * 6 + environment.drop;
    cam.updateProjectionMatrix();
  };
  const setShadowSize = (size: number) => {
    if (key.shadow.mapSize.x === size) return;
    key.shadow.mapSize.set(size, size);
    sun.shadow.mapSize.set(size / 2, size / 2);
    for (const { shadow } of [key, sun]) {
      shadow.map?.dispose();
      shadow.map = null;
    }
    shareOut([key, sun]);
  };
  /** Light and floor follow what stands on a built stage, and what moves on it. */
  const cover = () => {
    const { box } = sun.shadow, { radius: r } = fitted, { x, y, z } = sun.position;
    box.copy(site.shading).expandByPoint(new THREE.Vector3(at.x - r, at.y - r, 0)).expandByPoint(new THREE.Vector3(at.x + r, at.y + r, Math.min(2 * r, TALL)));
    box.min.z = 0;
    box.expandByScalar(ROOM);
    // As far as the shadow of its highest edge falls.
    box.union(box.clone().translate(new THREE.Vector3(-x, -y, 0).multiplyScalar(box.max.z / z)));
    box.min.z = -0.05;
    ground.cover(box.clone().union(site.bounds));
  };
  const turn = () => {
    lamps.rotation.z = site.visible ? -at.yaw : 0;
  };
  const apply = (s: Surroundings, scene: THREE.Scene) => {
    const b = BACKDROPS[s.backdrop] ?? BACKDROPS[DEFAULT_SURROUNDINGS.backdrop];
    hemi.color.set(b.sky);
    hemi.groundColor.set(b.ground);
    hemi.intensity = b.hemi;
    key.color.set(b.key);
    key.intensity = b.keyIntensity;
    rim.color.set(b.rim);
    rim.intensity = b.rimIntensity;
    scene.environmentIntensity = b.env;
    environment.motion = s.motion;
    floor.apply(b, s.floor);
    ground.apply(b, s.floor);
    sun.color.set(b.key);
    sun.intensity = b.keyIntensity;
    setGradient(backdrop.uniforms, b.top, b.bottom);
    site.visible = sun.visible = ground.group.visible = s.environment === 'built';
    key.visible = floor.group.visible = !site.visible;
    shareOut([key, sun]);
    turn();
    if (environment.id !== s.environment) {
      environment.apply(s.environment);
      fit(fitted.radius, fitted.floorZ, fitted.stance);
    }
  };
  return {
    group, site, aoHidden: [...floor.aoHidden, ground.group, backdrop.mesh, environment.seeThrough, site.seeThrough], fit, setShadowSize, apply,
    update(dt, building) {
      environment.update(dt);
      if (!site.visible) return;
      cover();
      ground.measure(building);
    },
    shift(x, y, yaw) {
      at = { x, y, yaw };
      turn();
      world.rotation.z = -yaw;
      world.position.set(-(Math.cos(yaw) * x + Math.sin(yaw) * y), Math.sin(yaw) * x - Math.cos(yaw) * y, 0);
      world.updateMatrixWorld(true);
      floor.shift(x, y, yaw);
    },
    supportBelow: (x, y, z) => (site.visible ? site : environment).supportBelow(x, y, z),
    sceneryHit: (ray) => (site.visible ? site : environment).hit(ray),
    props: eitherShelf(site.shelf, environment.props, () => site.visible),
  };
}
