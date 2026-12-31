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
    rolldownOptions: {
      output: {
        // Bibliotecas em arquivos à parte: elas quase nunca mudam. Quando só o jogo é atualizado, quem já o abriu baixa de
        // novo uns 75 kB, e não 460 kB, porque o resto continua no cache do navegador.
        codeSplitting: {
          groups: [
            { name: 'phaser', test: /node_modules[\\/]phaser/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
});
