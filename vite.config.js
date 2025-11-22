import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
  },
  server: {
    port: 5173,
    strictPort: true
  },
  resolve: {
    alias: {
      '~electron': path.resolve(__dirname, './electron'),
    },
  },
  optimizeDeps: {
    exclude: ['prismjs']
  },
  define: {
    'import.meta.env.VITE_MODE': JSON.stringify(process.env.NODE_ENV || 'development'),
    global: 'globalThis',
  },
});