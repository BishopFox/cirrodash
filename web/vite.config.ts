import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Get the backend port from environment variable, default to 3000
// In Vite config, we'll use process.env at build time
const backendPort = process.env.CIRRO_DASH_PORT || '3000';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    include: [
      'bin-pack',
      'graphlib',
      '@neo4j-bloom/dagre',
      'cytoscape',
      'cytoscape-cose-bilkent',
    ],
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,

    proxy: {
      "/api": {
        target: `http://127.0.0.1:${backendPort}`,
        changeOrigin: true,
        ws: true,
      },
    },
  },
})
