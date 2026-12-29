import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    babel({ presets: [reactCompilerPreset()] })
  ],

  server: {
    port: 5173,
    open: true,
    allowedHosts: [
      'backhand-postcard-ungreased.ngrok-free.dev',
    ],
    // El front llama a /api en su propio origen y Vite lo reenvía a la API local.
    // Así funciona también por ngrok: el navegador no puede llamar a localhost desde una página pública.
    proxy: {
      '/api': {
        target: 'http://localhost:5006',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
  