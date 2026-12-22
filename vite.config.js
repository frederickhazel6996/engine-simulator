import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` writes two self-contained pages that open with a double click: dist/index.html (the engine)
// and dist/prompt.html (served at /prompt). A single-file build takes one page at a time, so it runs twice.
export default defineConfig(({ mode }) => {
  const prompt = mode === 'prompt';
  return {
    plugins: [react(), viteSingleFile()],
    assetsInclude: ['**/*.bin'],
    build: {
      chunkSizeWarningLimit: 20000,
      emptyOutDir: !prompt,
      rollupOptions: { input: prompt ? 'prompt.html' : 'index.html' },
    },
  };
});
