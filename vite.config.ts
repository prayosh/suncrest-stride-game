import {defineConfig, Plugin} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

function copyAssetsPlugin(): Plugin {
  return {
    name: 'copy-assets-to-dist',
    closeBundle() {
      const src = path.resolve(process.cwd(), 'assets');
      const dest = path.resolve(process.cwd(), 'dist', 'assets');
      if (fs.existsSync(src)) {
        fs.cpSync(src, dest, {recursive: true});
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), copyAssetsPlugin()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
});
