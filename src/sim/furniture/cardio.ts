// A sala de cardio, onde os Reds treinam a Estamina (pedido do dono). Nos três tamanhos: a média e a grande são a
// pequena repetida, módulo a módulo. Em cada um há uma esteira e uma bicicleta ergométrica, cada uma com um Red, que não troca de aparelho.
// Os objetos foram escolhidos pelo Claude: tudo é coisa de gente grande, no tamanho real. Todo `x` é a partir do meio do módulo.

import { CM } from '../aquarium/map.ts';
import { middlesOf, type Modules } from './modules.ts';
import type { PlacedSpot } from './spots.ts';

/** Os dois aparelhos de cada módulo, da esquerda para a direita. */
export const CARDIO_TASKS = ['treadmill', 'bike'] as const;
export type CardioTask = (typeof CARDIO_TASKS)[number];

/**
 * Até onde cada um anda: a frente do aparelho. Subir nele é só do desenho (PERCH, em cardioMachines.ts), como o degrau das rodas de hamster:
 * para a simulação, o Red fica aqui.
 */
export const CARDIO_POSTS: Record<CardioTask, { x: number; depth: number }> = {
  treadmill: { x: -74, depth: 86 },
  bike: { x: 62, depth: 84 },
};

export const CARDIO = {
  /**
   * A esteira: uma tira de câmara de ar de bicicleta em volta de dois protetores labiais, de 1,9 x 6,8 cm, ligados por dois palitos de picolé.
   * `half`: do meio até o eixo de cada rolo; `radius`: do eixo até a face de fora da tira; `belt`: metade da largura dela.
   */
  treadmill: { x: -78, depth: 132, half: 58, radius: 1 * CM, belt: 19, roller: 3.4 * CM, stick: { half: 5.7 * CM, tall: 0.5 * CM, apart: 21.5 } },
  /** O painel da esteira: um pedômetro, apoiado em dois lápis. `x`: a partir do meio da esteira. `turn`: um pouco para o vidro, para se ler. */
  console: { x: 42, y: 75, halfWidth: 2.2 * CM, halfTall: 1.6 * CM, thick: 0.45 * CM, turn: 0.95, post: 26, bar: 60 },
  /**
   * A bicicleta, de tocos de lápis de cor. Tudo a partir do eixo dos pedais (`x` e `depth`), com a frente para a direita.
   * `arm`: do eixo até cada pedal; `pedal`: de quanto para cada lado eles ficam; `hub`: o botão de camisa que faz de coroa.
   */
  bike: {
    x: 74, depth: 126, axle: 24, arm: 7.4, pedal: 8.5, hub: 0.64 * CM,
    /** O selim: uma palheta de violão. `y`: o lado de cima dela. */
    saddle: { x: -12, y: 48 },
    /** O guidão: um clipe de papel encapado. `x` e `y`: onde as mãos seguram; `apart`: de quanto para cada lado. */
    grip: { x: 14, y: 68, apart: 8 },
    /** A roda: um hand spinner pequeno, de 4,6 cm. `lobe`: o raio de cada ponta. */
    wheel: { x: 39, y: 27, radius: 2.3 * CM, lobe: 6.2, half: 3 },
    /** Os dois lápis atravessados no chão. */
    feet: { back: -24, front: 62, half: 2.8 * CM, radius: 3.3 },
    head: { x: 36, y: 57 },
  },
  /** O cartaz na parede do fundo. */
  poster: { x: 14, y: 116, halfWidth: 2.7 * CM, halfTall: 3.5 * CM },
  /** A medalha: uma moeda de 25 centavos, em uma fita de presente. `y`: o meio dela; `hook`: a altura da tachinha. */
  medal: { x: -74, y: 104, radius: 1.25 * CM, hook: 142 },
  /** A corda de pular: um barbante, com duas tampas de caneta como punhos. `y`: o alto. Pendurada baixo, perto do chão (pedido do dono). */
  rope: { x: -136, y: 92, reach: 9, drop: 52 },
  /** A toalha: um paninho de limpar óculos, dobrado em um palito de dente. Também baixa, no vão entre os aparelhos: atrás da bicicleta, não se veria. */
  towel: { x: 31, y: 42, halfWidth: 1.9 * CM, halfTall: 2.9 * CM },
  /** A bola de pilates: uma bolinha de pingue-pongue, de 4 cm. */
  ball: { x: 146, depth: 212, radius: 2 * CM },
  /** O colchonete: uma atadura enrolada, em pé. Deitada atrás da esteira, parecia um pedaço dela. `half`: metade da altura. */
  mat: { x: 1, depth: 216, radius: 1.2 * CM, half: 3 * CM },
};

/** Os lugares de quem treina, da esquerda para a direita. */
export const cardioSpotsOf = (modules: Modules): PlacedSpot[] => middlesOf(modules).flatMap((middle) =>
  CARDIO_TASKS.map((kind) => ({ kind, x: middle + CARDIO_POSTS[kind].x, depth: CARDIO_POSTS[kind].depth })));
