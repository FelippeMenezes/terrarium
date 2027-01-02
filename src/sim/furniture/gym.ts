// A academia, onde os Reds treinam o Vigor (pedido do dono). São dois aparelhos por módulo, em que dois Reds se revezam. As salas média
// e grande são a pequena repetida.
// Os objetos foram escolhidos pelo Claude: tudo é coisa de gente grande, no tamanho real. Todo `x` é a partir do meio do módulo.

import { CM } from '../aquarium/map.ts';
import { middlesOf, type Modules } from './modules.ts';
import type { PlacedSpot } from './spots.ts';

/** Os dois aparelhos, na ordem do rodízio: a barra de agachar e o puxador. */
export const GYM_TASKS = ['lift', 'pull'] as const;
export type GymTask = (typeof GYM_TASKS)[number];

/** Onde cada um fica: diante da barra, de frente para o vidro; e de lado, diante do puxador. */
export const GYM_POSTS: Record<GymTask, { x: number; depth: number }> = {
  lift: { x: -84, depth: 106 },
  pull: { x: 46, depth: 122 },
};

export const GYM = {
  /**
   * A barra de agachar: um prego de 13 cm, com três tampinhas de garrafa de cada lado. Ela corre diante de dois lápis em pé e pende de dois
   * elásticos: por isso sobe sozinha quando alguém a larga. `rest`: a altura dela parada; `top` e `low`: com o Red em pé e agachado.
   */
  bar: {
    x: -84, depth: 112, half: 6.5 * CM, radius: 0.24 * CM, rest: 59.6, top: 60.6, low: 38,
    cap: { radius: 1.6 * CM, thick: 0.6 * CM, at: [39, 45, 51] }, elastic: 25,
  },
  /** Os dois lápis, de 17,5 cm, cada um em pé dentro de uma porca, e o palito de picolé que os liga, com o nome da academia. */
  rack: { x: -84, depth: 118.5, apart: 33, radius: 0.35 * CM, height: 17.5 * CM, sign: { y: 143, halfWidth: 5.4 * CM, halfTall: 0.55 * CM } },
  /** O puxador: uma torre de hashis presos com elásticos, com duas bobinas de costura como roldanas, a `pulley` de altura. */
  tower: { x: 130, depth: 118, apart: 25, height: 18 * CM, pulley: 146, reel: 1 * CM, rod: 12 },
  /**
   * O pegador, um palito de fósforo pendurado em um barbante. `top`: parado, alto demais para quem está no chão; `up`: com os braços
   * esticados; `low`: puxado até o peito. Ele e os pesos estão no mesmo barbante: o que um desce, os outros sobem.
   */
  handle: { x: 59.5, depth: 118, half: 2.1 * CM, top: 84, up: 74, low: 48 },
  /** Os pesos: borrachas de duas cores, de 4,2 x 1,8 x 1,1 cm. `lifted`: quantas das de cima vão junto com o barbante. */
  weights: { halfWidth: 2.1 * CM, halfDepth: 0.9 * CM, height: 1.1 * CM, count: 6, lifted: 3, floor: 5 },
  /** O espelho: um CD, de 12 cm, na parede do fundo. */
  disc: { x: -84, y: 92, radius: 6 * CM },
  /** O cartaz na parede do fundo. */
  poster: { x: 12, y: 112, halfWidth: 2.9 * CM, halfTall: 3.8 * CM },
  /** O pote de suplemento: um tubo de filme fotográfico, com rótulo novo. */
  tub: { x: 72, depth: 212, radius: 1.6 * CM, height: 5 * CM },
  /** O saco de pancada: uma rolha de vinho, pendurada no cano de água. `y`: o meio dela. */
  bag: { x: -149, depth: 204, y: 72, radius: 1.2 * CM, height: 4.5 * CM },
  /** Cadeados, que servem de kettlebell. `half`: metade da largura. */
  locks: [{ x: -14, depth: 196, half: 1.5 * CM, turn: 0.2 }, { x: 22, depth: 202, half: 1.2 * CM, turn: -0.3 }],
  /** Halteres: parafusos com uma porca em cada ponta, deitados no chão. */
  dumbbells: [{ x: 8, depth: 162, half: 1.5 * CM, turn: 0.25 }, { x: 88, depth: 176, half: 1.3 * CM, turn: -0.3 }],
  /** Bolas de peso: bolinhas de gude. */
  marbles: [{ x: -46, depth: 222, radius: 1 * CM }, { x: 112, depth: 226, radius: 0.8 * CM }],
};

/** Os dois lugares de cada módulo, na ordem do rodízio. */
export const gymSpotsOf = (modules: Modules): PlacedSpot[] => middlesOf(modules).flatMap((middle) =>
  GYM_TASKS.map((kind) => ({ kind, x: middle + GYM_POSTS[kind].x, depth: GYM_POSTS[kind].depth })));
