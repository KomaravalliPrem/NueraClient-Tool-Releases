import react from '@vitejs/plugin-react'; // or vue, etc.
import path from 'path'; // Need to import 'path' for this
// vite.config.js
import { defineConfig } from 'vite';


export default defineConfig({
  plugins: [react()],
  base: './', // <--- THIS IS KEY!
  build: {
    outDir: 'dist', // Or whatever your output directory is
  },
  resolve: {
    alias: {
      '~electron': path.resolve(__dirname, './electron'),
    },
  },
});