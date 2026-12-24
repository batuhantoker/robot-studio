/** What the airfield is painted with: runway markings, concrete slabs, hangar doors and rows of windows. */
import * as THREE from 'three';
import { RUNWAY } from '../terrain';

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]): THREE.CanvasTexture {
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
export function runwayTexture(): THREE.CanvasTexture {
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

export function concrete(seed: number, panel: number): THREE.CanvasTexture {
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

export function doorTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 128, (g) => {
    g.fillStyle = '#7f8894';
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    for (let x = 0; x < 256; x += 8) g.fillRect(x, 0, 2, 128);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    for (let x = 0; x <= 256; x += 64) g.fillRect(x - 2, 0, 4, 128);
  });
}

export function windowsTexture(rows: number, cols: number): THREE.CanvasTexture {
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
