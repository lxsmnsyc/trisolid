import path from 'node:path';
import solid from '@solidjs/vite-plugin';
import trisolid from 'trisolid/vite';
import { defineConfig } from 'vite';
import code from './plugins/code.ts';
import content from './plugins/content.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

export default defineConfig({
  // Start mode renders `src/App.tsx` inside `src/Document.tsx` on the server
  // and hydrates it in the browser. `scripts/prerender.ts` writes every page
  // to HTML after the build. The trisolid plugin compiles the `?three` imports of 3D files.
  plugins: [content(ROOT), code(ROOT), solid({ start: true, ssr: true }), trisolid()],
  server: {
    fs: {
      // The header reads the library's version from the workspace.
      allow: [ROOT],
    },
  },
});
