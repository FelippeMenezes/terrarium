// O estande de tiro ao alvo, onde os Reds vão desenvolver a Observação (pedido do dono). Cada módulo tem duas raias, e as salas maiores são a pequena repetida (pedido do dono).
// Os objetos foram escolhidos pelo Claude: tudo é coisa de gente grande, no tamanho real. Todo `x` é a partir do meio do módulo.

import { CM } from '../aquarium/map.ts';
import { MATCHBOX } from './kitchen.ts';
import { middlesOf, type Modules } from './modules.ts';
import type { PlacedSpot } from './spots.ts';

/** As duas raias, da esquerda para a direita, com o nome da arma que se usa em cada uma. */
export const RANGE_TASKS = ['rifle', 'bow'] as const;
export type RangeTask = (typeof RANGE_TASKS)[number];

/** Onde cada um atira. As duas raias são iguais e paralelas: tudo o que é de uma raia se mede a partir daqui. */
export const RANGE_POSTS: Record<RangeTask, { x: number; depth: number }> = {
  rifle: { x: -128, depth: 118 },
  bow: { x: 22, depth: 118 },
};

/** Do atirador até o alvo. Vai para o lado e para o fundo: de frente para o vidro, não se veria o alvo; de costas, só se veriam as costas dele. */
const SHOT = { x: 96, depth: 60 };
/** Quanto o alvo se vira para quem atira, em radianos. Menos que o certo, para continuar de frente para o vidro. */
const FACING = 0.35;

export const RANGE = {
  shot: SHOT,
  /**
   * O alvo: um cartão de visita em pé, de 5 x 9 cm, com uma silhueta. Pende do teto por um fio, preso por um prendedor de papel. `y`: o
   * meio dele; `hook`: onde o fio se prende; `bull`: a altura da mosca, a partir do meio do cartão.
   */
  target: { x: SHOT.x, depth: SHOT.depth, y: 60, halfWidth: 2.5 * CM, halfTall: 4.5 * CM, hook: 114, bull: -3, turn: FACING },
  /**
   * O que segura as balas: uma esponja de cozinha, de 11 x 7,5 x 2,5 cm, em pé (pedido do dono, a partir de fotos). A fibra verde (`pad`) fica
   * na frente, e ela se vira para o tiro, para a espuma amarela aparecer na lateral.
   */
  sponge: {
    // O cartão gira inteiro sem encostar nela
    x: SHOT.x + 17, depth: SHOT.depth + 33, halfWidth: 3.75 * CM, height: 11 * CM, half: 1.25 * CM, pad: 0.7 * CM, turn: 0.9,
  },
  /** O balcão: a caixa de fósforos da cozinha e do depósito, em pé sobre a lixa, atravessada na raia (pedido do dono). */
  counter: { x: 30, depth: 18.75, halfWidth: MATCHBOX.length / 2, height: MATCHBOX.width, half: MATCHBOX.height / 2, turn: Math.atan2(SHOT.x, SHOT.depth) },
  /**
   * Um abafador de ouvido e um par de óculos de reserva, iguais aos de quem atira, cada um pendurado em uma tachinha, na parede entre as raias
   * (pedido do dono). `y`: a tachinha; `reach`: quanto cada um ocupa para cada lado; `drop`: e para baixo.
   */
  muffs: { x: 40, y: 124, reach: 15, drop: 20 },
  goggles: { x: 74, y: 124, reach: 9, drop: 20 },
  /** Uma bolacha de chope com um alvo desenhado, e três alfinetes de mapa, como dardos. */
  coaster: { x: -122, y: 104, radius: 4.2 * CM },
  /** Três dedais empilhados, como as latas de um tiro ao alvo de parque. */
  thimbles: { x: -143, depth: 212, radius: 0.95 * CM, height: 2.3 * CM },
};

/** Os lugares de quem atira, dois por módulo. */
export const rangeSpotsOf = (modules: Modules): PlacedSpot[] => middlesOf(modules).flatMap((middle) =>
  RANGE_TASKS.map((kind) => ({ kind, x: middle + RANGE_POSTS[kind].x, depth: RANGE_POSTS[kind].depth })));
