export interface SidebarSection {
  title: string;
  /** Doc slugs, which are file names in `src/content/docs` without `.md`. */
  pages: string[];
}

/** The docs in sidebar order. Every doc must be listed here. */
export const SIDEBAR: SidebarSection[] = [
  {
    title: 'Getting started',
    pages: ['install', 'first-scene'],
  },
  {
    title: 'Guides',
    pages: [
      'canvas-and-frame-loop',
      'primitives-and-props',
      'pointer-events',
      'loading-assets',
      'vite-plugin',
      'instancing',
      'testing',
    ],
  },
  {
    title: 'Extras',
    pages: [
      'extra-gltf',
      'extra-texture',
      'extra-orbit-controls',
      'extra-pointer-lock-controls',
      'extra-environment',
      'extra-html',
      'extra-center',
      'extra-bounds',
    ],
  },
  {
    title: 'Concepts',
    pages: ['how-it-works', 'comparison'],
  },
  {
    title: 'Reference',
    pages: [
      'api-core',
      'api-components',
      'api-events',
      'api-loading',
      'api-testing',
      'api-vite',
      'api-extras',
    ],
  },
];
