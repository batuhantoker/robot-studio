/** What stands on the airfield: arched hangars, a control tower, a terminal and a windsock. */
import * as THREE from 'three';
import { doorTexture, windowsTexture } from './textures';

export const metal = (colour: string) => new THREE.MeshStandardMaterial({ color: colour, roughness: 0.55, metalness: 0.35 });
const matte = (colour: string) => new THREE.MeshStandardMaterial({ color: colour, roughness: 0.9, metalness: 0 });

/** An arched hangar: walls, a barrel roof, and doors on the side facing the apron (-y). */
export function hangar(w: number, d: number, wall: number, rise: number): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, d, wall), metal('#d3d7dc'));
  body.position.z = wall / 2;
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, d * 1.02, 48, 1, false, -Math.PI / 2, Math.PI), metal('#a9b1ba'));
  roof.scale.set(1, 1, rise / (w / 2));
  roof.position.z = wall;
  const door = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.82, wall * 0.92), new THREE.MeshStandardMaterial({ map: doorTexture(), roughness: 0.6, metalness: 0.3 }));
  door.rotation.x = Math.PI / 2;
  door.position.set(0, -d / 2 - 0.02, wall * 0.46);
  for (const m of [body, roof, door]) m.castShadow = m.receiveShadow = true;
  g.add(body, roof, door);
  return g;
}

export function tower(): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 17), matte('#cfcac1'));
  shaft.position.z = 8.5;
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 0.6, 8), matte('#bdb8af'));
  deck.rotation.x = Math.PI / 2;
  deck.position.z = 17.3;
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 4.6, 3.6, 8, 1, true), new THREE.MeshStandardMaterial({ color: '#28394b', roughness: 0.08, metalness: 0.6, side: THREE.DoubleSide }));
  cab.rotation.x = Math.PI / 2;
  cab.position.z = 19.4;
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 0.5, 8), matte('#e9e6e0'));
  roof.rotation.x = Math.PI / 2;
  roof.position.z = 21.45;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4, 6), metal('#8d949c'));
  mast.rotation.x = Math.PI / 2;
  mast.position.z = 23.7;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff3b30' }));
  beacon.position.z = 25.8;
  for (const m of [shaft, deck, cab, roof]) m.castShadow = m.receiveShadow = true;
  g.add(shaft, deck, cab, roof, mast, beacon);
  return g;
}

export function terminal(): THREE.Group {
  const g = new THREE.Group();
  const w = 40, d = 14, h = 7;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), matte('#d8d5ce'));
  body.position.z = h / 2;
  const band = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.96, h * 0.8), new THREE.MeshStandardMaterial({ map: windowsTexture(2, 14), roughness: 0.35, metalness: 0.1 }));
  band.rotation.x = Math.PI / 2;
  band.position.set(0, -d / 2 - 0.03, h / 2);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, d + 1.2, 0.5), matte('#8d9399'));
  roof.position.z = h + 0.25;
  for (const m of [body, roof]) m.castShadow = m.receiveShadow = true;
  g.add(body, band, roof);
  return g;
}

/** A windsock on a pole, striped orange and white, swinging in a light breeze. */
export function windsock(): { group: THREE.Group; sock: THREE.Object3D } {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 6.5, 8), metal('#9aa1a8'));
  pole.rotation.x = Math.PI / 2;
  pole.position.z = 3.25;
  const sock = new THREE.Group();
  sock.position.z = 6.3;
  const stripes = 5, length = 3.6;
  for (let i = 0; i < stripes; i++) {
    const r0 = 0.45 - (0.22 * i) / stripes, r1 = 0.45 - (0.22 * (i + 1)) / stripes;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, length / stripes, 16, 1, true), matte(i % 2 ? '#f4f2ee' : '#ff6a1a'));
    (seg.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    seg.rotation.z = -Math.PI / 2;
    seg.position.x = (i + 0.5) * (length / stripes);
    seg.castShadow = true;
    sock.add(seg);
  }
  g.add(pole, sock);
  return { group: g, sock };
}
