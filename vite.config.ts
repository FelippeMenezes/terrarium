import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: {
    // Chrome 109 é o último que roda no Windows 7. Isto converte a SINTAXE do
    // JavaScript, mas não adiciona APIs novas do navegador que faltem nele.
    target: 'chrome109',
    // O Phaser sozinho passa do limite padrão de aviso (500 kB).
    chunkSizeWarningLimit: 1600,
  },
});
