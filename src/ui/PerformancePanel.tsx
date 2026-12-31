import { session, world } from '../session.ts';

const BYTES_PER_MB = 1024 * 1024;

/** Memória usada pelo JavaScript, em texto. */
function usedHeap(): string {
  // performance.memory só existe no Chrome, e por isso não está nos tipos padrão.
  const { memory } = performance as Performance & { memory?: { usedJSHeapSize: number } };
  return memory ? `${Math.round(memory.usedJSHeapSize / BYTES_PER_MB)} MB` : 'n/d';
}

/** Números para acompanhar se o jogo está leve. */
export function PerformancePanel() {
  return (
    <section>
      <h2>Desempenho</h2>
      <dl>
        <dt>FPS</dt><dd>{Math.round(session.fps)}</dd>
        <dt>CPU por quadro</dt><dd>{session.frameCost.toFixed(1)} ms</dd>
        <dt>Memória do JS</dt><dd>{usedHeap()}</dd>
        <dt>Desenho</dt><dd>{session.renderer}</dd>
        <dt>Reds</dt><dd>{world.residents.length}</dd>
      </dl>
    </section>
  );
}
