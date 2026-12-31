// O que se pode mudar pelo endereço da página, como em https://site/?reds=50&renderer=canvas.
// Qualquer pessoa escreve o que quiser ali. Por isso o texto nunca é usado direto: só vale um valor da lista ou um número
// dentro do limite, e todo o resto cai no padrão.

import { MAX_RESIDENTS } from '../sim/world/settings.ts';

/** O que foi pedido pelo endereço. */
interface UrlOptions {
  /** `?renderer=canvas`: usa o modo sem placa de vídeo, mesmo que haja uma. */
  forceCanvas: boolean;
  /** `?reds=100`: quantos Reds já estão no aquário ao abrir. */
  population: number;
}

const DEFAULT_POPULATION = 200;

/** Lê as opções. `search`: a parte do endereço a partir do `?`. */
export function readUrlOptions(search: string): UrlOptions {
  const params = new URLSearchParams(search);
  return { forceCanvas: params.get('renderer') === 'canvas', population: readPopulation(params.get('reds')) };
}

/** O número de Reds pedido, ou o padrão se o texto não servir. */
function readPopulation(text: string | null): number {
  // Só algarismos: Number() também aceitaria "1e3", "0x10" e um texto vazio
  if (!text || !/^\d{1,6}$/.test(text)) return DEFAULT_POPULATION;
  return Math.min(Number(text), MAX_RESIDENTS);
}
