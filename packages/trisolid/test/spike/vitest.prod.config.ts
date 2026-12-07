import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vitest/config';

// Runs `*.prod.tsx` spike tests against the production builds of `solid-js` and
// `@solidjs/signals`. Run from `packages/trisolid`:
// `pnpm exec vitest run -c test/spike/vitest.prod.config.ts`
// Vite resolves its `development|production` condition from `NODE_ENV`.
process.env.NODE_ENV = 'production';

export default defineConfig({
  plugins: [solid({ dev: false })],
  resolve: { conditions: ['browser', 'production'] },
  ssr: { resolve: { conditions: ['browser', 'production'] } },
  test: {
    environment: 'jsdom',
    include: ['test/spike/**/*.prod.tsx'],
  },
});
