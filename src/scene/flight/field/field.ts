/**
 * The airfield: a marked runway, a taxiway out to a concrete apron, two arched hangars, a terminal, a control
 * tower and a windsock. Buildings are solid: `roofAt` says how high one stands at a point.
 */
import * as THREE from 'three';
import { RUNWAY } from '../terrain';
import { hangar, metal, terminal, tower, windsock } from './buildings';
import { canvasTexture, concrete, runwayTexture } from './textures';

interface Footprint {
  x: number;
  y: number;
  hx: number;
  hy: number;
  top: number;
}

export interface Field {
  group: THREE.Group;
  /** Top of the building at (x, y), or null on open ground. */
  roofAt(x: number, y: number): number | null;
  update(dt: number): void;
}

const APRON = { x: -20, y: 88, hx: 190, hy: 30 };

function decal(w: number, h: number, map: THREE.Texture | null, colour: string, z: number, order: number): THREE.Mesh {
  const material = new THREE.MeshLambertMaterial({ color: colour, map, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -2 * order });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.z = z;
  mesh.receiveShadow = true;
  return mesh;
}

export function createField(): Field {
  const group = new THREE.Group();
  group.name = 'flight-field';
  const runway = decal(RUNWAY.length, RUNWAY.width, runwayTexture(), '#ffffff', 0.02, 2);
  const shoulder = decal(RUNWAY.length + 16, RUNWAY.width + 10, null, '#8f9a78', 0.01, 1);
  const apronTex = concrete(7, 8);
  apronTex.repeat.set((APRON.hx * 2) / 40, (APRON.hy * 2) / 40);
  // Half a slab over, so no joint runs right under the pad and the camera.
  apronTex.offset.set(1 / 16, 1 / 16);
  const apron = decal(APRON.hx * 2, APRON.hy * 2, apronTex, '#ffffff', 0.02, 2);
  apron.position.set(APRON.x, APRON.y, 0.02);
  const taxi = decal(14, APRON.y - APRON.hy - RUNWAY.width / 2 + 2, null, '#4a4d52', 0.018, 2);
  taxi.position.set(-110, (APRON.y - APRON.hy + RUNWAY.width / 2) / 2, 0.018);
  const taxiLine = decal(0.5, APRON.y - APRON.hy - RUNWAY.width / 2, null, '#f2c12e', 0.025, 3);
  taxiLine.position.set(-110, (APRON.y - APRON.hy + RUNWAY.width / 2) / 2, 0.025);
  group.add(shoulder, runway, apron, taxi, taxiLine);

  const footprints: Footprint[] = [];
  const place = (o: THREE.Object3D, x: number, y: number, hx: number, hy: number, top: number) => {
    o.position.set(x, y, 0);
    group.add(o);
    footprints.push({ x, y, hx, hy, top });
  };
  place(hangar(46, 34, 8, 9), -60, 138, 23, 17, 17);
  place(hangar(34, 28, 7, 7), 0, 135, 17, 14, 14);
  place(terminal(), 62, 128, 20, 7, 7.5);
  place(tower(), 110, 126, 6, 6, 21.7);
  const sock = windsock();
  sock.group.position.set(150, -24, 0);
  group.add(sock.group);

  // Edge lights along the runway, the kind a low pass shows.
  const lights = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.15, 0.45, 8).rotateX(Math.PI / 2).translate(0, 0, 0.22), metal('#e7e2d6'), 2 * Math.floor(RUNWAY.length / 30 + 1));
  let n = 0;
  const m = new THREE.Matrix4();
  for (let x = -RUNWAY.length / 2; x <= RUNWAY.length / 2 + 1e-6; x += 30) {
    for (const y of [-RUNWAY.width / 2 - 1.2, RUNWAY.width / 2 + 1.2]) lights.setMatrixAt(n++, m.makeTranslation(x, y, 0));
  }
  lights.count = n;
  group.add(lights);

  let t = 0;
  return {
    group,
    roofAt(x, y) {
      let top: number | null = null;
      for (const f of footprints) if (Math.abs(x - f.x) <= f.hx && Math.abs(y - f.y) <= f.hy) top = Math.max(top ?? 0, f.top);
      return top;
    },
    update(dt) {
      t += dt;
      sock.sock.rotation.z = 0.5 + 0.12 * Math.sin(t * 0.7) + 0.05 * Math.sin(t * 2.3);
      sock.sock.rotation.y = 0.18 + 0.06 * Math.sin(t * 1.9);
    },
  };
}

/** A landing pad sized to the craft: concrete, a yellow ring, and an H. */
export function createPad(radius: number): THREE.Mesh {
  const tex = canvasTexture(512, 512, (g) => {
    g.clearRect(0, 0, 512, 512);
    g.beginPath();
    g.arc(256, 256, 250, 0, Math.PI * 2);
    g.fillStyle = '#9c9a94';
    g.fill();
    g.lineWidth = 22;
    g.strokeStyle = '#f2c12e';
    g.beginPath();
    g.arc(256, 256, 200, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#f4f3ef';
    g.fillRect(170, 150, 36, 212);
    g.fillRect(306, 150, 36, 212);
    g.fillRect(170, 238, 172, 36);
  });
  const material = new THREE.MeshLambertMaterial({ map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), material);
  mesh.receiveShadow = true;
  mesh.name = 'flight-pad';
  return mesh;
}

export const PAD_AT = { x: -150, y: APRON.y };
