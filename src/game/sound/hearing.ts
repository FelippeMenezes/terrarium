// O "ouvido" do jogo: quanto se escuta de um som, conforme a aproximação da câmera e o lugar dele na tela.
// São só contas, sem nada do navegador. Para afinar o som do jogo, comece pelos números daqui.

import { clamp, smooth } from '../../sim/math.ts';

/**
 * Aproximação da câmera, em pixels da tela por unidade do mundo. Um Red tem 86 unidades: em `silent` ele aparece com uns
 * 34 pixels, e em `full`, com uns 95.
 */
export const ZOOM = { silent: 0.4, full: 1.1 };
/** Distância do centro da tela: 0 = no centro, 1 = na borda. Até `clear`, ouve-se tudo; de `silent` em diante, nada. */
export const FOCUS = { clear: 0.12, silent: 1.1 };
/** Quanto o som vai para o lado, na borda da tela. Com 1, sairia de uma caixa só, o que cansa em fone de ouvido. */
const MAX_PAN = 0.7;
/** Abaixo disto (uns 36 dB a menos que o mais alto) ninguém nota: o som nem é tocado. */
export const INAUDIBLE = 0.016;

/** De 0 (longe, silêncio) a 1 (perto). Usa o logaritmo porque a roda do mouse multiplica o zoom, em vez de somar. */
export const closeness = (zoom: number): number => smooth(Math.log(zoom), Math.log(ZOOM.silent), Math.log(ZOOM.full));

/**
 * De 0 a 1, conforme o lugar na tela: `across` e `down` vão de -1 a 1, de borda a borda. O quadrado faz o som cair depressa
 * logo que sai do centro, e é isso que dá a sensação de foco: no meio do caminho até a borda, já se ouve bem menos da metade.
 */
export function focus(across: number, down: number): number {
  const away = clamp((Math.hypot(across, down) - FOCUS.clear) / (FOCUS.silent - FOCUS.clear), 0, 1);
  return (1 - away) ** 2;
}

/** De que lado vem: -1 = esquerda, 1 = direita. */
export const panOf = (across: number): number => clamp(across, -1, 1) * MAX_PAN;
