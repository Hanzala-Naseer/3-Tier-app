import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development, /api is proxied to the local backend. In Kubernetes, the Ingress routes /api to the backend service.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': process.env.VITE_DEV_API_TARGET || 'http://localhost:5000' },
  },
});
