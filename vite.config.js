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
  define: {
    'process.env': {},
    'process.platform': JSON.stringify(process.platform),
    'process.version': JSON.stringify(process.version),
    'process': JSON.stringify({ 
        env: {}, 
        platform: process.platform, 
        version: process.version,
        type: 'renderer'
    }),
    global: 'globalThis',
  },
});