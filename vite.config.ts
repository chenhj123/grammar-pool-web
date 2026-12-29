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
    // `host: true` → Vite 监听 0.0.0.0，局域网里的其他电脑可以用
    // http://<本机IP>:5173 直接打开这个站点（默认只监听 localhost，外部访问不了）。
    host: true,
    // 内网穿透（花生壳 zicp.vip 等）访问时，Host 头不在 Vite 默认白名单里，
    // 会返回 "This host is not allowed"。这里放行内网穿透使用的域名。
    allowedHosts: [
      'a4080477p0.zicp.vip',
      // 花生壳子域名（. 开头表示匹配任意子域）
      '.zicp.vip',
    ],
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
