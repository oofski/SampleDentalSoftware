import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// Mock Dental renderer build configuration.
// `base: './'` is essential: the packaged Electron app loads index.html over the
// file:// protocol, so all asset references must be relative rather than absolute.
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // Keep chunks reasonable; this is a fully bundled offline app.
    chunkSizeWarningLimit: 1500,
  },
});
