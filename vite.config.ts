import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const apiTarget = process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:3000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    proxy: {
      // The backend's `CORS_ORIGINS` is empty, so the browser calls it
      // through this proxy in development instead of reaching it directly.
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // The heavy libraries are only needed by some pages, so they get a
        // chunk of their own instead of growing every bundle.
        advancedChunks: {
          groups: [
            { name: 'charts', test: /node_modules\/(recharts|d3-.*)\// },
            {
              name: 'markdown',
              test: /node_modules\/(react-markdown|remark-.*|rehype-.*|mdast-.*|micromark.*|unist-.*)\//,
            },
            { name: 'base-ui', test: /node_modules\/@base-ui\// },
          ],
        },
      },
    },
  },
});
