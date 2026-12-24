/** The strokes the part drawings are made of: side views, 128 wide, standing on y = 108. */
export type Attrs = Record<string, string | number>;

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs, ...parts: SVGElement[]): SVGElementTagNameMap[K] {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  el.append(...parts);
  return el;
}

export const GROUND = 108;
export const INK = '#26313d', METAL = '#909daa', LIGHT = '#e5eaf0', BLUE = '#1689be', DARK = '#46515d';

export const shape = (d: string, fill = INK, stroke = 'none', width = 1): SVGElement => svg('path', { d, fill, stroke, 'stroke-width': width });
export const line = (d: string, width = 2, color = INK): SVGElement => shape(d, 'none', color, width);
export const box = (x: number, y: number, width: number, height: number, fill = INK, rx = 2): SVGElement => svg('rect', { x, y, width, height, fill, rx });
export const disc = (cx: number, cy: number, r: number, fill = INK): SVGElement => svg('circle', { cx, cy, r, fill });
export const group = (...parts: SVGElement[]): SVGElement => svg('g', {}, ...parts);

export const joint = (x: number, y: number, r = 5): SVGElement => group(disc(x, y, r), disc(x, y, r * 0.6, METAL), disc(x, y, r * 0.3, LIGHT));

export function wheel(x: number, r: number): SVGElement {
  const y = GROUND - r;
  const tread = svg('circle', { cx: x, cy: y, r: r - 1, fill: 'none', stroke: '#111922', 'stroke-dasharray': '3 3', 'stroke-width': r > 12 ? 3 : 2 });
  return group(disc(x, y, r), tread, disc(x, y, r * 0.59, METAL), disc(x, y, r * 0.47), disc(x, y, r * 0.22, LIGHT));
}

/** `view` of a drawing, on a soft shadow; `size` shrinks it onto the ground, for a small robot beside a large one. */
export function drawing(view: string, size: number, shadow: number, ...parts: SVGElement[]): SVGElement {
  const at = `translate(${64 * (1 - size)} ${GROUND * (1 - size)}) scale(${size})`;
  return svg('svg', { class: 'part-art', viewBox: view, 'aria-hidden': 'true', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    svg('ellipse', { cx: 64, cy: GROUND - 1, rx: shadow * size, ry: 4 * size, fill: '#1d354d', opacity: 0.12 }), svg('g', { transform: at }, ...parts));
}
