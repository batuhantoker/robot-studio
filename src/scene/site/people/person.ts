/** A person as they are drawn: one mesh bent by its bones, posed from what is remembered of them. */
import * as THREE from 'three';
import { type PersonMemory, standing } from '../../../core/site/people/person';
import type { Drawing } from '../drawing';
import { figure } from './figure';
import { LOOKS } from './looks';
import { peopleMaterials } from './materials';
import { mover } from './motion/mover';
import { Rig } from './motion/rig';

export interface Looks {
  /** From 1 to 8. */
  look: number;
  /** As the look has it when it isn't said. */
  helmet?: boolean;
  vest?: boolean;
}

/** One mesh for everybody who looks the same, made when it is first needed. */
const made = new Map<string, THREE.BufferGeometry>();
let drawn = 0;

export function drawPerson({ look, helmet, vest }: Looks): Drawing<PersonMemory> {
  const n = (((Math.round(look) - 1) % LOOKS.length) + LOOKS.length) % LOOKS.length, as = LOOKS[n], on = helmet ?? !!as.helmet.on, bright = vest ?? as.vest, key = `${n} ${on} ${bright}`;
  if (!made.has(key)) made.set(key, figure(as, on, bright));
  const shape = made.get(key)!, rig = new Rig(as.body, shape.userData.wide), mesh = new THREE.SkinnedMesh(shape, peopleMaterials()), body = new THREE.Group(), group = new THREE.Group();
  mesh.add(...rig.bones);
  mesh.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(rig.bones);
  mesh.bind(skeleton);
  // Holds however they bend; three.js would measure the first pose and keep to it.
  mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-0.36, -0.36, 0), new THREE.Vector3(0.36, 0.36, as.body.tall));
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0.9), 1.3);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.shared = true;
  group.add(body.add(mesh));
  group.addEventListener('removed', () => skeleton.dispose());
  // Nobody breathes in step with their neighbour.
  const own = (drawn++ % 97) * 2.63, move = mover(rig, own);
  mover(rig, own)(standing(), 0);
  return {
    group,
    pose(m, time) {
      body.position.set(m.at.x, m.at.y, 0);
      body.rotation.z = m.at.yaw;
      move(m, time);
    },
  };
}
