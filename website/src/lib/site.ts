/**
 * Where the site is served, for links that must be absolute: Open Graph,
 * canonical links and llms.txt. The prerender script reads this file too, so it
 * imports nothing.
 */
export const SITE_URL = 'https://trisolid.pages.dev';

export const SITE_NAME = 'trisolid';

/** The share image, rendered from `scripts/og.html` by `pnpm og`. */
export const OG_IMAGE = {
  path: '/og.png',
  width: 1200,
  height: 630,
  alt: 'Three.js scenes as plain Solid 2.0 components: a Mesh component whose rotation updates each frame, with 0 component re-renders.',
};

/** Joins a site path to the site URL. */
export function toAbsoluteUrl(pathname: string): string {
  return new URL(pathname, SITE_URL).href;
}
