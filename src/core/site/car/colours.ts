/** The colours the car can be painted in. */
export const COLOURS = {
  blue: { label: 'Blue', hex: '#1f5f9e' },
  red: { label: 'Red', hex: '#b3151f' },
  white: { label: 'White', hex: '#eef0f1' },
  green: { label: 'Green', hex: '#3d6b57' },
  yellow: { label: 'Yellow', hex: '#e8b21c' },
  graphite: { label: 'Graphite', hex: '#4a5058' },
} as const;

export type ColourId = keyof typeof COLOURS;
