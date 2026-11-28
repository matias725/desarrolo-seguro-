import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// La interfaz React se compila a frontend/dist y la sirve el mismo Express
// (un solo origen: la cookie de sesión y el token CSRF funcionan sin CORS).
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false, // no publicar el código fuente
    assetsInlineLimit: 0, // sin data: URIs para scripts/estilos (CSP estricta)
  },
  server: {
    // En desarrollo (npm run dev) la API sigue en Express :3000.
    proxy: { '/api': 'http://localhost:3000', '/health': 'http://localhost:3000', '/img': 'http://localhost:3000', '/imagenes': 'http://localhost:3000' },
  },
});
