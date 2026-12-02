import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/** Live editing behind the Basic-authenticated 30002 and 30011 proxies. */
export default defineConfig({
  root: '/data/Apitest/ApiTest-Frontend',
  plugins: [react()],
  cacheDir: '/data/apitest-runtime/frontend-vite-cache/.vite',
  server: {
    host: '127.0.0.1',
    port: 30014,
    strictPort: true,
    allowedHosts: ['152.136.19.189', '127.0.0.1', 'localhost'],
    // Let each browser connect back through the port it used to load /@vite/client.
    hmr: { protocol: 'ws' },
    proxy: { '/api': { target: 'http://127.0.0.1:18082', changeOrigin: false } },
  },
})
