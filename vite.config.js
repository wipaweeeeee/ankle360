import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative links, so it works at any address
  build: {
    chunkSizeWarningLimit: 900, // three.js is most of the bundle
  },
});
