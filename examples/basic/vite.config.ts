import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [solid()],
  build: {
    // three alone is about 700 kB.
    chunkSizeWarningLimit: 800,
  },
});
