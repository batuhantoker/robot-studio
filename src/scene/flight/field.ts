/**
 * The airfield: a marked runway, a taxiway out to a concrete apron, two arched hangars, a terminal, a control
 * tower and a windsock. Buildings are solid: `roofAt` says how high one stands at a point.
 */
import * as THREE from 'three';
import { RUNWAY } from './terrain';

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

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

function speckle(g: CanvasRenderingContext2D, w: number, h: number, base: string, amount: number, seed = 1): void {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < w * h * 0.04; i++) {
    const v = rnd() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${amount * rnd()})`;
    g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}

/** Runway markings to scale: edge lines, centreline dashes, threshold bars, designators and aiming points. */
function runwayTexture(): THREE.CanvasTexture {
  const ppm = 10, W = RUNWAY.length * ppm, H = RUNWAY.width * ppm;
  return canvasTexture(W, H, (g) => {
    speckle(g, W, H, '#45484d', 0.16);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = 0; x < W; x += 24 * ppm) g.fillRect(x, 0, 2, H);
    g.fillStyle = '#eeeeea';
    g.fillRect(0, 0.6 * ppm, W, 0.9 * ppm);
    g.fillRect(0, H - 1.5 * ppm, W, 0.9 * ppm);
    for (let x = 60 * ppm; x < W - 60 * ppm; x += 50 * ppm) g.fillRect(x, H / 2 - 0.45 * ppm, 30 * ppm, 0.9 * ppm);
    for (const end of [0, 1]) {
      g.save();
      if (end) {
        g.translate(W, H);
        g.rotate(Math.PI);
      }
      for (let i = 0; i < 8; i++) {
        const y = 2.2 * ppm + i * 2.5 * ppm + (i >= 4 ? 2.4 * ppm : 0);
        g.fillRect(6 * ppm, y, 30 * ppm, 1.6 * ppm);
      }
      g.save();
      g.translate(46 * ppm, H / 2);
      g.rotate(Math.PI / 2);
      g.font = `bold ${9 * ppm}px Inter, Arial, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(end ? '27' : '09', 0, 0);
      g.restore();
      for (const y of [H / 2 - 7 * ppm, H / 2 + 3.5 * ppm]) g.fillRect(110 * ppm, y, 45 * ppm, 3.5 * ppm);
      g.restore();
    }
  });
}

function concrete(seed: number, panel: number): THREE.CanvasTexture {
  return canvasTexture(512, 512, (g) => {
    speckle(g, 512, 512, '#a7a49c', 0.1, seed);
    g.strokeStyle = 'rgba(70,66,60,0.14)';
    g.lineWidth = 1;
    for (let i = 0; i <= 512; i += 512 / panel) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 512);
      g.moveTo(0, i);
      g.lineTo(512, i);
      g.stroke();
    }
  }, [1, 1]);
}

function decal(w: number, h: number, map: THREE.Texture | null, colour: string, z: number, order: number): THREE.Mesh {
  const material = new THREE.MeshLambertMaterial({ color: colour, map, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -2 * order });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.z = z;
  mesh.receiveShadow = true;
  return mesh;
}

const metal = (colour: string) => new THREE.MeshStandardMaterial({ color: colour, roughness: 0.55, metalness: 0.35 });
const matte = (colour: string) => new THREE.MeshStandardMaterial({ color: colour, roughness: 0.9, metalness: 0 });

function doorTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 128, (g) => {
    g.fillStyle = '#7f8894';
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    for (let x = 0; x < 256; x += 8) g.fillRect(x, 0, 2, 128);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    for (let x = 0; x <= 256; x += 64) g.fillRect(x - 2, 0, 4, 128);
  });
}

function windowsTexture(rows: number, cols: number): THREE.CanvasTexture {
  return canvasTexture(512, 128, (g) => {
    g.fillStyle = '#d8d5ce';
    g.fillRect(0, 0, 512, 128);
    const ch = 128 / rows, cw = 512 / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const grad = g.createLinearGradient(0, r * ch, 0, (r + 1) * ch);
        grad.addColorStop(0, '#2b3a4a');
        grad.addColorStop(1, '#4c6378');
        g.fillStyle = grad;
        g.fillRect(c * cw + cw * 0.12, r * ch + ch * 0.25, cw * 0.76, ch * 0.5);
      }
    }
  });
}

/** An arched hangar: walls, a barrel roof, and doors on the side facing the apron (-y). */
function hangar(w: number, d: number, wall: number, rise: number): THREE.Group {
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

function tower(): THREE.Group {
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

function terminal(): THREE.Group {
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
function windsock(): { group: THREE.Group; sock: THREE.Object3D } {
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
