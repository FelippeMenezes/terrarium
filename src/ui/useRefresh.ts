import { useEffect, useReducer } from 'react';

/**
 * Redesenha o painel 4 vezes por segundo, lendo o estado atual da simulação.
 * Fazer isso a cada quadro (60 vezes) gastaria CPU à toa em um PC velho.
 */
export function useRefresh(milliseconds: number): void {
  // O número em si não importa: mudar o estado é o jeito de pedir ao React que redesenhe
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    const timer = setInterval(refresh, milliseconds);
    return () => clearInterval(timer);
  }, [milliseconds]);
}
