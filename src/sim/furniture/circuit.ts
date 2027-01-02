// A sala de circuito, inspirada no crossfit, onde os Reds treinam a Agilidade (pedido do dono). São dois exercícios, em que dois Reds se
// revezam: as ondas de corda e o pneu, que se joga para a frente. A média e a grande são a pequena repetida, módulo a módulo (pedido do dono).
// Os objetos foram escolhidos pelo Claude: tudo é coisa de gente grande, no tamanho real. Todo `x` é a partir do meio do módulo.

import { BACK_WALL, CM } from '../aquarium/map.ts';
import { middlesOf, type Modules } from './modules.ts';
import type { PlacedSpot } from './spots.ts';

/** Os dois exercícios, na ordem do rodízio: a corda e o pneu. */
export const CIRCUIT_TASKS = ['ropes', 'flip'] as const;
export type CircuitTask = (typeof CIRCUIT_TASKS)[number];

/** O pneu: de um carrinho de controle remoto, com 6,2 cm de diâmetro e 2,4 de largura. `hole`: o raio do vão da roda. */
const TIRE = { x: 73, depth: 150, radius: 3.1 * CM, wide: 2.4 * CM, hole: 1.75 * CM };
/** Do pneu deitado até os pés de quem vai jogá-lo. */
const GAP = 14;
/**
 * Do meio do trecho até o meio do pneu deitado, de cada lado. Ao ser jogado, ele se apoia na beirada, fica em pé bem no meio do trecho e
 * cai do outro lado: anda o diâmetro mais a largura.
 */
const LYING = TIRE.radius + TIRE.wide / 2;

/** Onde cada um fica: diante da corda; e, no pneu, o meio do trecho. Quem joga fica a `TIRE_STAND` dele, do lado em que o pneu está. */
export const CIRCUIT_POSTS: Record<CircuitTask, { x: number; depth: number }> = {
  ropes: { x: -140, depth: 135 },
  flip: { x: TIRE.x, depth: TIRE.depth },
};
export const TIRE_STAND = LYING + TIRE.radius + GAP;

export const CIRCUIT = {
  tire: { ...TIRE, gap: GAP, lying: LYING },
  /** A corda: um cadarço grosso de bota, de 4,5 mm, passado em um pitão preso no chão. `tip`: a ponteira de plástico, que serve de pegador. */
  rope: { radius: 0.225 * CM, tip: 1.5 * CM },
  /** O pitão. `y`: o meio da argola dele. */
  anchor: { x: -36, depth: 166, y: 0.95 * CM, radius: 0.75 * CM },
  /** O caixote de saltar: um cubo mágico de chaveiro, de 3,5 cm. */
  cube: { x: -6, depth: 214, half: 1.75 * CM, turn: 0.3 },
  /** Um pneu de reserva, igual ao outro, em pé, encostado na parede do fundo. `lean`: a inclinação dele. */
  spare: { x: 128, depth: 222, lean: 0.14 },
  /** O quadro com o treino do dia: um bloquinho de recado adesivo, de 7,6 cm. */
  note: { x: -84, y: 104, half: 3.8 * CM },
  /** O relógio da parede: um cronômetro de cozinha, com ímã. */
  timer: { x: 12, y: 116, halfWidth: 3.2 * CM, halfTall: 2 * CM, thick: 1.2 * CM },
  /**
   * As cordas de escalar: duas, do mesmo cadarço do exercício, cada uma com um laço em um alfinete de cabeça redonda, espetado
   * na parede (pedido do dono). `y`: a ponta de baixo, acima do pneu de reserva; `pin`: a altura do alfinete. */
  climbs: { x: 92, depth: BACK_WALL - 4.5, apart: 17, y: 60, pin: 148 },
};

/** Os lugares de cada módulo, na ordem do rodízio. */
export const circuitSpotsOf = (modules: Modules): PlacedSpot[] => middlesOf(modules).flatMap((middle) =>
  CIRCUIT_TASKS.map((kind) => ({ kind, x: middle + CIRCUIT_POSTS[kind].x, depth: CIRCUIT_POSTS[kind].depth })));
