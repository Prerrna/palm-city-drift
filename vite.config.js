import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    minify: 'terser',
    chunkSizeWarningLimit: 2000
  },
  server: {
    port: 3000,
    host: true,
    open: false,
    proxy: {
      '/ws': {
        target: 'ws://localhost:3001',
        ws: true
      }
    }
  }
});
