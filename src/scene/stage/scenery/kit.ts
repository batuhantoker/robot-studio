/** Shared parts for the settings around the robot: textures, materials, boxes, loose parts and floor markings. */
import * as THREE from 'three';

export const YELLOW = '#f2b51d';

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, color = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const paint = (color: string, roughness = 0.6, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

export const glass = (tint = '#d7e7ef', opacity = 0.16) =>
  new THREE.MeshStandardMaterial({ color: tint, roughness: 0.04, metalness: 0, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });

const shade = <T extends THREE.Mesh>(m: T): T => {
  m.castShadow = m.receiveShadow = true;
  return m;
};

/** A box centred on the origin. */
export const box = (w: number, d: number, h: number, m: THREE.Material) => shade(new THREE.Mesh(new THREE.BoxGeometry(w, d, h), m));

/** A box standing with its base centred on (x, y, z), added to `parent`. */
export function block(parent: THREE.Object3D, w: number, d: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const b = box(w, d, h, m);
  b.position.set(x, y, z + h / 2);
  parent.add(b);
  return b;
}

/** A cylinder along z, centred on the origin. */
export const cylinder = (r: number, h: number, m: THREE.Material, segments = 32, top = r) =>
  shade(new THREE.Mesh(new THREE.CylinderGeometry(top, r, h, segments).rotateX(Math.PI / 2), m));

/** Scenery that moves: a click on it does not set a pick or place spot. */
export const moving = <T extends THREE.Object3D>(o: T): T => ((o.userData.moving = true), o);

/** A loose object a hand or gripper can take away, a magnet only when it is steel; `size` is its full extent (m). */
export const prop = <T extends THREE.Object3D>(o: T, label: string, size: [number, number, number], steel = false): T =>
  ((o.userData.prop = { label, size, steel }), o);

export type PartKind = 'carton' | 'block' | 'can';

/** A loose part to pick up, standing on `z` at (x, y) of `parent`: a carton, a machined block or a can, sized from `s`. */
export function loosePart(parent: THREE.Object3D, s: number, kind: PartKind, color: string, x: number, y: number, z: number, yaw = 0): THREE.Mesh {
  const size: [number, number, number] = kind === 'carton' ? [0.16 * s, 0.12 * s, 0.1 * s] : kind === 'block' ? [0.09 * s, 0.09 * s, 0.09 * s] : [0.075 * s, 0.075 * s, 0.11 * s];
  const m = kind === 'can'
    ? cylinder(size[0] / 2, size[2], paint(color, 0.3, 0.6), 28)
    : box(size[0], size[1], size[2], paint(color, kind === 'carton' ? 0.85 : 0.45, kind === 'block' ? 0.1 : 0));
  m.position.set(x, y, z + size[2] / 2);
  m.rotation.z = yaw;
  parent.add(m);
  return prop(m, kind === 'carton' ? 'Carton' : kind === 'block' ? 'Block' : 'Can', size);
}

/** A small stand-alone table with its top at `top`, for parts to wait on. */
export function sideTable(parent: THREE.Object3D, s: number, x: number, y: number, top: number): void {
  const w = 0.5 * s, d = 0.42 * s, t = 0.025 * s, leg = 0.03 * s;
  const frame = paint('#59626e', 0.45, 0.5);
  block(parent, w, d, t, paint('#d9dde2', 0.35, 0.2), x, y, top - t);
  for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) block(parent, leg, leg, top - t, frame, x + a * (w / 2 - leg), y + b * (d / 2 - leg));
}

/** Paint on the floor: not a surface a spot stands on. */
const marking = <T extends THREE.Object3D>(o: T): T => ((o.userData.marking = true), o);

/** Diagonal yellow and black stripes, four tape widths per repeat. */
export const hazardTexture = () => canvasTexture(64, 16, (g) => {
  g.fillStyle = YELLOW;
  g.fillRect(0, 0, 64, 16);
  g.fillStyle = '#17191c';
  for (let x = -16; x < 64; x += 16) {
    g.beginPath();
    g.moveTo(x, 16);
    g.lineTo(x + 8, 16);
    g.lineTo(x + 16, 0);
    g.lineTo(x + 8, 0);
    g.closePath();
    g.fill();
  }
}, true);

/** A strip of floor marking from (x0, y0) to (x1, y1); its UVs repeat the texture once per four widths. */
export function floorStrip(parent: THREE.Object3D, m: THREE.Material, x0: number, y0: number, x1: number, y1: number, width: number): THREE.Mesh {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const geo = new THREE.PlaneGeometry(len, width);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * len) / (width * 4));
  const strip = marking(new THREE.Mesh(geo, m));
  strip.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.0005);
  strip.rotation.z = Math.atan2(y1 - y0, x1 - x0);
  strip.receiveShadow = true;
  parent.add(strip);
  return strip;
}

export const tapeMaterial = (map: THREE.Texture | null, color = '#ffffff') =>
  new THREE.MeshStandardMaterial({ map, color, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4 });

/** Seeded random numbers, so a setting looks the same every time it is built. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
