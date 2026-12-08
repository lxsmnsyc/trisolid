/** Reads a color token of the page, for the canvas, whose materials cannot read CSS variables. */
export default function readToken(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value === '' ? fallback : value;
}
