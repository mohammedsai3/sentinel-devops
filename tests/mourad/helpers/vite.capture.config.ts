// Configuration Vite dédiée aux captures War Room (QA Mourad).
// Identique à vite.config.ts, à ceci près que le proxy /api cible 127.0.0.1
// (évite la résolution IPv6 ::1 de "localhost" sur Windows, où le backend écoute en IPv4).
// Ne modifie pas la configuration fonctionnelle du projet.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  root: path.resolve(__dirname, '..', '..', '..'),
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    watch: {
      ignored: ['**/server/**', '**/server/data/**', '**/server/data/db.json', '**/*.tsbuildinfo'],
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
