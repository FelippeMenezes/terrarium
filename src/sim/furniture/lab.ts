// O laboratório de pesquisa tecnológica (`lab`). Tudo são objetos de tecnologia de hoje, no tamanho real, que no mundo dos Reds
// viram equipamento de ponta. O que se faz ali está em world/workRounds.ts; o que a pesquisa rende, o dono ainda vai definir.
// As medidas são por módulo, para os tamanhos maiores poderem repetir a sala pequena um dia.

import { BACK_WALL, CM, DOOR_DEPTH, MODULE_WIDTH, RED_HEIGHT_CM, WALL_WIDTH } from '../aquarium/map.ts';
import type { FloorPoint } from './kitchen.ts';
import { middlesOf, type Modules } from './modules.ts';
import type { PlacedSpot } from './spots.ts';

/** Do meio do módulo até a parede, na sala pequena. */
const INNER = MODULE_WIDTH / 2 - WALL_WIDTH;
/** Folga entre um móvel e a parede. */
const SNUG = 3;

/** SSD de 2,5 polegadas: 10 x 7 x 0,7 cm. */
const SSD = { halfWidth: 5 * CM, halfDepth: 3.5 * CM, thick: 0.7 * CM };
/** Metade do bloquinho de recado em que o drone pousa. */
const PAD = 3.8 * CM;
/** Onde acaba o batente da porta: metade do vão (DOOR_HALF, em rooms.ts) e a madeira em volta dele. */
const DOOR_END = DOOR_DEPTH + 34 + 5;
/** O robô, de lado para o vidro: metade da largura dele, de ombro a ombro, e quanto as costas e as mãos saem do meio. */
const ROBOT = { halfWidth: 17, back: 5.6, front: 11.6 };
/** Um passo de um Red: é o quanto o robô fica à frente da parede às costas dele (pedido do dono). */
const ROBOT_STEP = 3.5 * CM;
/** O telão e a mesa de comando têm o mesmo meio. */
const SCREEN_X = -22;

/** Os móveis de um módulo. `x`: a partir do meio dele; `y`, do piso; `depth`, do vidro até o meio do objeto. */
export const LAB = {
  /** Telão: um celular deitado, de 15 x 7,2 cm, preso na parede do fundo. */
  phone: { x: SCREEN_X, y: 112, halfWidth: 7.5 * CM, halfTall: 3.6 * CM, thick: 0.8 * CM },
  /** Mesa de comando: calculadora de bolso, de 8,5 x 5,4 cm, inclinada em cima de uma borracha em pé. `height`: o meio dela. */
  console: { x: SCREEN_X, depth: 186, halfWidth: 4.25 * CM, halfLong: 2.7 * CM, height: 46, tilt: 0.6 },
  /**
   * Computador quântico, que pende do teto: uma tampa dourada de pote e, embaixo dela, moedas cada vez menores (1 real, 25, 50 e 10
   * centavos), ligadas por fios de cobre, com um dedal na ponta. Fica no canto
   * esquerdo do fundo (pedido do dono), ligado ao telão por um cabo. `top`: a altura da tampa; `gap`: de um andar dele ao outro.
   */
  quantum: { x: -142, depth: 200, radius: 2 * CM, top: 172, gap: 20, coins: [1.35 * CM, 1.25 * CM, 1.15 * CM, 1 * CM], thimble: 2.2 * CM },
  /** Impressora 3D: um SSD como base, pregos de 10 cm como colunas e um carretel de linha como filamento. `height`: até o alto das colunas. */
  printer: { ...SSD, x: INNER - SNUG - SSD.halfWidth, depth: BACK_WALL - SNUG - SSD.halfDepth, height: 10 * CM },
  /**
   * Mini drone de brinquedo, de uns 5,5 cm com as hélices, pousado em um bloquinho de recado de 7,6 cm. Fica o mais perto possível da
   * parede direita e da porta (pedido do dono), e por isso é um obstáculo: ver obstacles.ts.
   */
  drone: { x: INNER - 1 - PAD, depth: DOOR_END + 1 + PAD, half: 2.75 * CM, pad: PAD },
  /**
   * Robô humanoide (pedido do dono, a partir de uma foto): um boneco articulado de 10 cm, da altura de um Red. Fica de costas para a
   * parede esquerda, a um passo dela, e o mais perto possível do vidro (pedido do dono): quem limita é a porta. Também é um obstáculo.
   */
  robot: { ...ROBOT, x: -INNER + 1 + ROBOT.back + ROBOT_STEP, depth: DOOR_END + 1 + ROBOT.halfWidth, height: RED_HEIGHT_CM * CM },
};

/** As etapas da pesquisa (regra do dono): lutar com o robô, pensar diante do telão e pilotar o drone. */
export type LabTask = 'spar' | 'compute' | 'fly';
/** Onde se fica em cada uma, a partir do meio do módulo: à direita do robô, diante da calculadora e à esquerda do drone. */
export const LAB_POSTS: Record<LabTask, FloorPoint> = {
  // A distância é a de um braço esticado: mais perto, o soco sairia para cima
  spar: { x: LAB.robot.x + 39, depth: LAB.robot.depth },
  compute: { x: LAB.console.x, depth: 147 },
  fly: { x: LAB.drone.x - 55, depth: 108 },
};
/** Lugares reserváveis, em cada módulo. */
export const labSpotsOf = (modules: Modules): PlacedSpot[] => middlesOf(modules).flatMap((middle) =>
  (Object.keys(LAB_POSTS) as LabTask[]).map((kind) => ({ kind, x: middle + LAB_POSTS[kind].x, depth: LAB_POSTS[kind].depth })));
