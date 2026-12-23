import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` writes one self-contained page per route, so each engine loads only itself and every page also opens
// with a double click. A single-file build takes one page at a time, so it runs once for each: index (the picker), amg,
// bmw, raptor, airbus and prompt.
export default defineConfig(({ mode }) => {
  const page = ['amg', 'bmw', 'raptor', 'airbus', 'prompt'].includes(mode) ? mode : 'index';
  return {
    plugins: [react(), viteSingleFile()],
    assetsInclude: ['**/*.bin'],
    build: {
      chunkSizeWarningLimit: 20000,
      emptyOutDir: page === 'index',
      rollupOptions: { input: page + '.html' },
    },
  };
});
