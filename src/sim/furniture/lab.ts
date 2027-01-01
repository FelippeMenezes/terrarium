// O laboratório de pesquisa tecnológica (`lab`). Tudo são objetos de tecnologia de hoje, no tamanho real, que no mundo dos Reds
// viram equipamento de ponta. O que se faz ali está em world/workRounds.ts; o que a pesquisa rende, o dono ainda vai definir.
// As medidas são por módulo: as salas média e grande são a pequena repetida.

import { CM, DOOR_DEPTH } from '../aquarium/map.ts';
import type { FloorPoint } from './kitchen.ts';
import { middlesOf, type Modules } from './modules.ts';
import type { PlacedSpot } from './spots.ts';

/** Onde acaba o batente da porta: metade do vão (DOOR_HALF, em rooms.ts) e a madeira em volta dele. */
const DOOR_END = DOOR_DEPTH + 34 + 5;
/** O telão e a mesa de comando têm o mesmo meio. */
const SCREEN_X = -22;
/** Meia largura do celular, e a borda preta em volta da tela dele (a mesma de labColor, em rooms.glsl). */
const PHONE_HALF = 7.5 * CM;
const PHONE_RIM = 2.4;

/** Os móveis de um módulo. `x`: a partir do meio dele; `y`, do piso; `depth`, do vidro até o meio do objeto. */
export const LAB = {
  /** Telão: um celular deitado, de 15 x 7,2 cm, preso na parede do fundo. */
  phone: { x: SCREEN_X, y: 112, halfWidth: PHONE_HALF, halfTall: 3.6 * CM, thick: 0.8 * CM },
  /**
   * Mesa de comando: uma calculadora horizontal, da largura da tela do telão (pedido do dono; 14,4 x 5,4 cm), inclinada em cima de
   * dois tripés. Não pode ser mais comprida: quem digita fica logo à frente. `height`: o meio dela.
   */
  console: { x: SCREEN_X, depth: 186, halfWidth: PHONE_HALF - PHONE_RIM, halfLong: 2.7 * CM, height: 52, tilt: 0.6 },
  /**
   * Os dois minitripés de câmera embaixo dela (pedido do dono, a partir de uma foto), de uns 5,5 cm de altura. `apart`: do meio da
   * calculadora ao meio de cada um; `reach`: do meio dele à ponta de cada perna. Uma perna vai para trás e duas, para a frente.
   */
  tripods: { apart: 34, reach: 22 },
  /**
   * Computador quântico, que pende do teto: uma tampa dourada de pote e, embaixo dela, moedas cada vez menores (1 real, 25, 50 e 10
   * centavos), ligadas por fios de cobre, com um dedal na ponta. Fica junto da porta da esquerda, no lugar que era do robô (pedido do
   * dono), ligado ao telão por um cabo. É um obstáculo: a ponta bateria na cabeça de um Red. `top`: a altura da tampa; `gap`: de um
   * andar dele ao outro.
   */
  quantum: { x: -142, depth: DOOR_END + 1 + 2 * CM, radius: 2 * CM, top: 172, gap: 20, coins: [1.35 * CM, 1.25 * CM, 1.15 * CM, 1 * CM], thimble: 2.2 * CM },
};

/**
 * Protótipo do raio laser crescedor (pedido do dono, a partir de uma imagem), um por módulo. `ray`: o canhão, uma
 * objetiva de câmera de uns 7,5 cm, desligada, pendurada no teto por dois clipes de papel, o mais perto possível do vidro, e apontada
 * para o peito de quem se testa (LAB_POSTS.ray), na frente dos discos. `head` é a lente, `tail`, a outra ponta. Ele só acende e dispara no teste: ver mechanisms/growthRay.ts. `discs`: quatro filtros de lente, de 4,6 cm, acesos, na parede do
 * fundo; `x` e `y` são os meios das duas colunas e das duas fileiras.
 */
export const GROWTH_RAY = {
  ray: { head: { x: 128.1, y: 121.5, depth: 63.9 }, tail: { x: 140, y: 160, depth: 12 }, radius: 19 },
  discs: { x: [82, 134], y: [50, 102], radius: 2.3 * CM, thick: 0.7 * CM },
};

/**
 * As etapas da pesquisa (regra do dono), em ordem: analisar o computador quântico, pensar diante do telão e se pôr na frente do canhão.
 */
export const LAB_TASKS = ['quantum', 'compute', 'ray'] as const;
export type LabTask = (typeof LAB_TASKS)[number];
/** Onde se fica em cada uma, a partir do meio do módulo. */
export const LAB_POSTS: Record<LabTask, FloorPoint> = {
  // À direita do computador, e um pouco atrás, para o rosto aparecer
  quantum: { x: -104, depth: 112 },
  // De costas para os discos. Mais para o fundo, o caminho reto desde a calculadora bateria no canto dela
  ray: { x: 108, depth: 160 },
  compute: { x: LAB.console.x, depth: 147 },
};
/** Lugares reserváveis, em cada módulo. */
export const labSpotsOf = (modules: Modules): PlacedSpot[] => middlesOf(modules).flatMap((middle) =>
  LAB_TASKS.map((kind) => ({ kind, x: middle + LAB_POSTS[kind].x, depth: LAB_POSTS[kind].depth })));
