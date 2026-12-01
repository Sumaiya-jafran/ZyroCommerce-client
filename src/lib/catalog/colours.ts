/**
 * Swatch colours for the colour names staff type on sizes ("Royal blue", "Navy"). The API stores
 * only the name, so the swatch is looked up here; an unknown name gets a neutral swatch and the
 * name is always shown or read out next to it.
 */
const SWATCHES: Record<string, string> = {
  black: '#111111',
  white: '#F3F1EA',
  cream: '#F2E8D0',
  red: '#C8102E',
  maroon: '#7A1F2B',
  burgundy: '#7A1F2B',
  pink: '#FF9EC4',
  orange: '#FF6B3D',
  yellow: '#E6F46A',
  gold: '#D4A017',
  green: '#0F3D2E',
  lime: '#B5E33D',
  teal: '#0E6E6E',
  sky: '#8EC9E8',
  blue: '#1B3FA0',
  navy: '#14213D',
  purple: '#3B2A63',
  violet: '#3B2A63',
  grey: '#8A8C93',
  gray: '#8A8C93',
  silver: '#C4C6CB',
  brown: '#6B4226',
};

export const UNKNOWN_SWATCH = '#D7D7D2';

/** "Royal blue" -> blue's swatch; tries the whole name first, then each word from the last. */
export function swatchFor(name: string): string {
  const clean = name.trim().toLowerCase();
  const whole = SWATCHES[clean];
  if (whole) return whole;
  const words = clean.split(/[\s/-]+/).reverse();
  for (const word of words) {
    const hit = SWATCHES[word];
    if (hit) return hit;
  }
  return UNKNOWN_SWATCH;
}
