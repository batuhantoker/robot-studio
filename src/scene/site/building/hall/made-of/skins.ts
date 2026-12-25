/** What a hall is made of: brick, concrete, sheet with ribs, steel, panes and lamps. */
import * as THREE from 'three';
import { rng } from '../../../../../core/math/random/rng';
import { once, picture } from '../../../paints';
import { concrete } from './grain';
import { roomLight } from './light';

const brick = () => picture('brick', 512, 512, (g) => {
  const next = rng(5), tones = ['#b28674', '#ab7f6d', '#b88d7b', '#a67968', '#b48977', '#a17564'];
  g.fillStyle = '#c0bbb4';
  g.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 12; row++) for (let i = -1; i < 8; i++) {
    const wide = 64, high = 512 / 12, tone = tones[Math.floor(next() * tones.length)];
    for (const x of i === -1 && !(row % 2) ? [] : [i * wide + (row % 2 ? wide / 2 : 0)]) {
      g.fillStyle = i === -1 ? tones[row % tones.length] : i === 7 && row % 2 ? tones[row % tones.length] : tone;
      g.fillRect(x + 1.4, row * high + 2.6, wide - 2.8, high - 5.2);
    }
  }
});

/** Across a rib of sheet: its crown, the way down, the valley, and the way up again. */
const CROWN = 34, DOWN = 43, VALLEY = 55, WIDE = 64;

const ribs = () => picture('ribs', WIDE, 4, (g) => {
  for (let x = 0; x < WIDE; x++) {
    const lean = x >= CROWN && x < DOWN ? 1 : x >= VALLEY ? -1 : 0;
    g.fillStyle = `rgb(${128 + lean * 70}, 128, ${lean ? 226 : 255})`;
    g.fillRect(x, 0, 1, 4);
  }
}, false);
const ribShade = () => picture('rib shade', WIDE, 4, (g) => {
  for (let x = 0; x < WIDE; x++) {
    const v = x < CROWN ? 255 : x < DOWN ? 214 : x < VALLEY ? 236 : 232;
    g.fillStyle = `rgb(${v}, ${v}, ${v})`;
    g.fillRect(x, 0, 1, 4);
  }
});
/** Flat panels 1 m wide with fine lines, and a joint between them. */
const lines = () => picture('panel lines', 512, 4, (g) => {
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 512, 4);
  g.fillStyle = 'rgba(70,80,90,0.10)';
  for (let x = 51; x < 512; x += 51) g.fillRect(x, 0, 2, 4);
  g.fillStyle = 'rgba(60,68,76,0.5)';
  g.fillRect(0, 0, 4, 4);
});

/** From the horizon up. */
const sky = () => picture('sky', 4, 256, (g) => {
  const fall = g.createLinearGradient(0, 256, 0, 0);
  for (const [at, color] of [[0, '#ffffff'], [0.25, '#f7fafc'], [0.5, '#e3edf6'], [1, '#c9def0']] as const) fall.addColorStop(at, color);
  g.fillStyle = fall;
  g.fillRect(0, 0, 4, 256);
});

const repeated = (t: THREE.Texture, u: number, v = 1): THREE.Texture => (t.repeat.set(u, v), t);

/** Sheet with ribs `pitch` apart. */
export const ribbed = (color: string, pitch: number): THREE.MeshStandardMaterial => once(`ribbed ${color} ${pitch}`, () => {
  const [map, normalMap] = [ribShade(), ribs()].map((t) => repeated(t.clone(), 1 / pitch));
  return roomLight(new THREE.MeshStandardMaterial({ color, map, normalMap, roughness: 0.55, metalness: 0.05 }), 0.45, 0.42);
});

const STEEL: Record<string, string> = { workshop: '#66747f', warehouse: '#a9b3bb', hangar: '#d3d8db', door: '#8b98a3' };

/** The paint on the steel of a hall. */
export const steelSkin = (type: string): THREE.MeshStandardMaterial =>
  once(`hall steel ${type}`, () => roomLight(new THREE.MeshStandardMaterial({ color: STEEL[type], roughness: 0.5, metalness: 0.1 }), 0.6, 0.3, false));

export const SKIN = {
  brick: () => once('brick', () => roomLight(new THREE.MeshStandardMaterial({ map: repeated(brick(), 0.5, 1), roughness: 0.9 }), 0.5, 0.36)),
  precast: () => once('precast', () => roomLight(new THREE.MeshStandardMaterial({ color: new THREE.Color(1.5, 1.52, 1.55), map: concrete(), roughness: 0.85 }), 0.5, 0.36)),
  panel: () => once('panel sheet', () => roomLight(new THREE.MeshStandardMaterial({ color: '#eceeef', map: repeated(lines(), 1), roughness: 0.5 }), 0.45, 0.42)),
  /** The sheet's own edge round windows and gates. */
  edge: () => once('sheet edge', () => roomLight(new THREE.MeshStandardMaterial({ color: '#dfe3e6', roughness: 0.6 }), 0.45, 0.42)),
  /** Doors for people. */
  door: () => once('hall door', () => roomLight(new THREE.MeshStandardMaterial({ color: '#d3dade', roughness: 0.5 }), 0.45, 0.36, false)),
  groove: () => once('groove', () => roomLight(new THREE.MeshStandardMaterial({ color: '#8f9aa3', roughness: 0.7 }), 0.45, 0.3, false)),
  /** Where walls are cut through. */
  cut: () => once('cut', () => roomLight(new THREE.MeshStandardMaterial({ color: '#5f6870', roughness: 0.8 }), 0.5, 0.3, false)),
  /** The foot that stays of a wall. */
  foot: () => once('wall foot', () => roomLight(new THREE.MeshStandardMaterial({ color: '#c3c7ca', roughness: 0.85 }), 0.5, 0.3, false)),
  /** Daylight behind panes: brighter than anything it falls on, and bluer the higher one looks. */
  sky: () => once('sky', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.35, 1.35, 1.35), map: repeated(sky(), 1, 1 / 10) })),
  daylight: () => once('daylight', () => new THREE.MeshBasicMaterial({ color: new THREE.Color('#e9f2fa').multiplyScalar(1.5) })),
  lamp: () => once('hall lamp', () => new THREE.MeshBasicMaterial({ color: new THREE.Color('#fffdf6').multiplyScalar(3) })),
} as const;
