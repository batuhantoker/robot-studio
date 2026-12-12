/**
 * Woods around the airfield: conifers and broadleaf trees in groves, low-poly and flat-shaded, each standing on a
 * soft dark patch so it sits on the ground without a shadow map covering a kilometre of country.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, random, smoothstep } from './noise';
import { FIELD, LAKE, heightAt, openness } from './terrain';

const paint = (g: THREE.BufferGeometry, colour: string) => {
  const c = new THREE.Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g.index ? g.toNonIndexed() : g;
};

/** Unit-height tree shapes, standing on z = 0. */
function conifer(): THREE.BufferGeometry {
  const trunk = paint(new THREE.CylinderGeometry(0.035, 0.05, 0.25, 6).rotateX(Math.PI / 2).translate(0, 0, 0.125), '#6b5240');
  const tiers = [[0.3, 0.45, 0.2], [0.24, 0.36, 0.45], [0.16, 0.3, 0.68]].map(([r, h, z]) =>
    paint(new THREE.ConeGeometry(r, h, 7).rotateX(Math.PI / 2).translate(0, 0, z + h / 2), '#ffffff'));
  return mergeGeometries([trunk, ...tiers])!;
}

function broadleaf(): THREE.BufferGeometry {
  const trunk = paint(new THREE.CylinderGeometry(0.04, 0.06, 0.45, 6).rotateX(Math.PI / 2).translate(0, 0, 0.225), '#6e5644');
  const crowns = [[0, 0, 0.62, 0.3], [0.13, 0.06, 0.52, 0.22], [-0.11, -0.07, 0.55, 0.23], [0.02, -0.1, 0.78, 0.2]].map(([x, y, z, r]) =>
    paint(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), '#ffffff'));
  return mergeGeometries([trunk, ...crowns])!;
}

function blobTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.25)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

interface Tree {
  x: number;
  y: number;
  h: number;
  broad: boolean;
}

/** Where trees grow: groves out in the country, never on the field, in the lake or high on the hills. */
function plant(): Tree[] {
  const rnd = random(20261211), out: Tree[] = [];
  for (let tries = 0; tries < 40000 && out.length < 2600; tries++) {
    const r = 260 + 1700 * Math.sqrt(rnd()), a = rnd() * Math.PI * 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (Math.abs(x) < FIELD.x + 30 && Math.abs(y) < FIELD.y + 30) continue;
    if (Math.hypot((x - LAKE.x) / LAKE.rx, (y - LAKE.y) / LAKE.ry) < 1.25) continue;
    const grove = fbm(x / 210 + 40, y / 210 - 13, 3);
    const keep = smoothstep(0.47, 0.62, grove) * openness(x, y) * (1 - smoothstep(90, 200, heightAt(x, y)));
    if (rnd() > keep * 0.9 + 0.012) continue;
    out.push({ x, y, h: 8 + 11 * rnd(), broad: fbm(x / 400 - 9, y / 400 + 5, 2) + 0.25 * rnd() > 0.62 });
  }
  return out;
}

export function createTrees(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'flight-trees';
  const trees = plant();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const kinds = [false, true].map((broad) => {
    const list = trees.filter((t) => t.broad === broad);
    const mesh = new THREE.InstancedMesh(broad ? broadleaf() : conifer(), material, list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    const rnd = random(broad ? 7 : 3);
    list.forEach((t, i) => {
      const w = t.h * (broad ? 0.95 : 0.75) * (0.85 + 0.3 * rnd());
      q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), rnd() * Math.PI * 2);
      m.compose(p.set(t.x, t.y, heightAt(t.x, t.y) - 0.2), q, s.set(w, w, t.h));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.set(broad ? '#5d8a3a' : '#3d6a3c').offsetHSL((rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.1));
    });
    mesh.computeBoundingSphere();
    return { mesh, list };
  });
  // The patch of shade under each crown.
  const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), trees.length);
  const m = new THREE.Matrix4();
  trees.forEach((t, i) => {
    const w = t.h * 0.9;
    blobs.setMatrixAt(i, m.makeScale(w, w, 1).setPosition(t.x + 0.12 * t.h, t.y + 0.1 * t.h, heightAt(t.x, t.y) + 0.06));
  });
  blobs.computeBoundingSphere();
  blobs.renderOrder = 1;
  group.add(blobs, ...kinds.map((k) => k.mesh));
  return group;
}
