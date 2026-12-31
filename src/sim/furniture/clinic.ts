// O ambiente clínico (`clinic`): onde os Reds pesquisam a saúde deles. Tudo são objetos de clínica e de hospital, no tamanho
// real. As medidas são por módulo: as salas média e grande são a pequena repetida.

import { BACK_WALL, CM, MODULE_WIDTH, WALL_WIDTH } from '../aquarium/map.ts';
import { middlesOf, type Modules } from './modules.ts';
import type { PlacedSpot } from './spots.ts';
import type { FloorPoint } from './kitchen.ts';
import { DESK_PATH } from './storage.ts';

/** Do meio do módulo até a parede, na sala pequena. */
const INNER = MODULE_WIDTH / 2 - WALL_WIDTH;
/** Folga entre um móvel e a parede. */
const SNUG = 2;

/** Maca de rodinhas, de 14 x 4,8 cm, com os cabos: um Red deitado tem 10. */
const GURNEY = { halfLength: 7 * CM, halfDepth: 2.4 * CM };
const GURNEY_X = -INNER + SNUG + GURNEY.halfLength;
const GURNEY_DEPTH = 103;
/** Quanto as rodas passam do estrado, para o vidro. */
const WHEELS_OUT = 3;
/** Do cotonete dos soros até a beirada: das bolsinhas, para o lado, e da tampa que o segura, para a frente. */
const DRIP = { arm: 9, reach: 13.5, foot: 9 };

/** Os remédios: um pote plástico de vitaminas, de 9,5 cm, e um frasco de vidro âmbar de antibiótico, de 11,5. */
const JARS = { vitamins: { radius: 2.4 * CM, height: 9.5 * CM }, antibiotic: { radius: 2.4 * CM, height: 11.5 * CM } };
/** Da parede da direita e da do fundo até o meio do antibiótico. */
const CORNER = SNUG + 2.8 * CM;

/** Os móveis de um módulo. `x`: a partir do meio dele; `y`, do piso; `depth`, do vidro até o meio do objeto. */
export const CLINIC = {
  /**
   * Maca de palitos de madeira, com pés em X, grades e rodas de carrinho. Fica junto do vidro, o mais à frente que a porta deixa
   * (pedido do dono), e por isso é um obstáculo: ver obstacles.ts.
   * `deck`: altura do estrado; `wheel`: raio das rodas.
   */
  gurney: { ...GURNEY, x: GURNEY_X, depth: GURNEY_DEPTH, wheelsOut: WHEELS_OUT, deck: 3.5 * CM, mattress: 0.8 * CM, wheel: 0.65 * CM },
  /** Do lado direito: o antibiótico no canto do fundo, e as vitaminas um pouco à frente. */
  jars: [
    { ...JARS.vitamins, x: INNER - CORNER - 40, depth: BACK_WALL - CORNER - 23 },
    { ...JARS.antibiotic, x: INNER - CORNER, depth: BACK_WALL - CORNER },
  ],
  /**
   * Lanterna pequena, de 8,5 cm, que serve de foco: `head` é o meio da lente, e `tail`, a outra ponta. Ela pende do teto,
   * à esquerda, por dois clipes de papel, um preso no outro (`links`: onde acaba cada um), e aponta para a direita.
   */
  torch: {
    head: { x: -80, y: 94, depth: 108 }, tail: { x: -120, y: 146, depth: 123 }, radius: 1.25 * CM,
    links: [{ x: -126, y: 168, depth: 124 }, { x: -126, y: 189, depth: 124 }],
  },
  /**
   * Esqueleto de estudo, de um Red, do tamanho de um de verdade: pendurado em um clipe esticado, em cima de um rolo de esparadrapo
   * de 1,25 cm (`base`). As proporções dele vêm do esqueleto dos Reds.
   */
  skeleton: { x: 55, depth: 224, base: { radius: 1.6 * CM, height: 1.25 * CM } },
  /**
   * Dois soros pequenos, um transparente e um vermelho, pendurados em um cotonete de coleta, em pé em uma tampa. Ficam na ponta
   * direita da maca, alinhados com a frente dela (pedido do dono). `arm`: do cotonete a cada um.
   */
  drip: {
    ...DRIP, x: GURNEY_X + GURNEY.halfLength + DRIP.reach + 1, depth: GURNEY_DEPTH - GURNEY.halfDepth - WHEELS_OUT + DRIP.foot, height: 9.5 * CM,
  },
  /** Relógio inteligente, com a pulseira esticada na parede: o monitor dos sinais vitais. 3,8 x 4,5 x 1,1 cm. */
  watch: { x: 14, y: 118, halfWidth: 1.9 * CM, halfTall: 2.25 * CM, thick: 1.1 * CM, strap: 40 },
};

/** Um comprimido da cartela, a partir do meio dela. `used`: já foi tomado, e sobrou só a bolha furada. */
interface Tablet { x: number; y: number; used: boolean }
/** Cartela de comprimidos, em pé no chão e apoiada na parede do fundo. `x`: o meio dela; `turn`: o giro dela, em radianos (de lado: um quarto de volta). */
interface Blister { x: number; halfWidth: number; halfTall: number; turn: number; tablet: number; tablets: Tablet[] }

/** Comprimidos em fileiras iguais. `used`: quais já foram tomados, contando da esquerda para a direita e de cima para baixo. */
const inRows = (columns: number, rows: number, across: number, down: number, used: number[], top = ((rows - 1) * down) / 2): Tablet[] =>
  Array.from({ length: columns * rows }, (_, i) => ({
    x: ((i % columns) - (columns - 1) / 2) * across, y: top - Math.floor(i / columns) * down, used: used.includes(i),
  }));

/** O quanto as cartelas se inclinam para trás, até encostar na parede, em radianos. */
export const BLISTER_LEAN = 0.14;
/**
 * As cartelas (pedido do dono, a partir de fotos), no tamanho real: antitérmico (9 x 3,9 cm, com a embalagem por cima da fileira de
 * baixo), analgésico (4 x 10,5) e opioide (5 x 4,4), que é oval. As duas compridas ficam atrás da maca, em pé, para aparecer por cima
 * dela: por isso a do antitérmico está de lado. A do opioide, mais baixa, fica no vão à direita dos soros.
 */
export const BLISTERS: Blister[] = [
  { x: -112, halfWidth: 4.5 * CM, halfTall: 1.95 * CM, turn: -Math.PI / 2, tablet: 0.62 * CM, tablets: inRows(5, 1, 1.72 * CM, 0, [1, 4], 1.12 * CM) },
  { x: -68, halfWidth: 2 * CM, halfTall: 5.25 * CM, turn: 0, tablet: 0.58 * CM, tablets: inRows(2, 5, 1.85 * CM, 1.95 * CM, [0, 3, 8]) },
  {
    x: -14, halfWidth: 2.5 * CM, halfTall: 2.2 * CM, turn: 0, tablet: 0.62 * CM,
    tablets: [[-0.7, 1.25, 0], [1, 1.1, 1], [-1, -1.15, 0], [0.75, -1.25, 0]].map(([x, y, used]) => ({ x: x! * CM, y: y! * CM, used: used === 1 })),
  },
];
/** Metade do espaço que a cartela ocupa na parede, já girada, e a que distância dela fica o pé. */
export function blisterReach({ halfWidth, halfTall, turn }: Blister): { wide: number; tall: number; foot: number } {
  const [cos, sin] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
  const tall = halfTall * cos + halfWidth * sin;
  return { wide: halfWidth * cos + halfTall * sin, tall, foot: 2 * tall * Math.sin(BLISTER_LEAN) };
}

/** Do corredor até as cartelas, dando a volta nos soros e na maca, por trás dela. O último ponto é de onde se olha para elas. */
const BLISTER_PATH: FloorPoint[] = [{ x: 4, depth: 95 }, { x: 0, depth: 163 }, { x: -20, depth: 177 }, { x: -90, depth: 183 }];
/** Do corredor até diante do relógio, ao lado do esqueleto. */
const WATCH_PATH: FloorPoint[] = [{ x: 25, depth: 95 }, { x: 25, depth: 188 }];
/**
 * Por onde se vai do corredor a cada lugar de trabalho, a partir do meio do módulo, e se volta de lá. A mesa e a cadeira são as do
 * depósito (`hasDesk`), aqui em branco, com poucas peças vermelhas (pedido do dono).
 */
export const CLINIC_PATHS = { blisters: BLISTER_PATH, watch: WATCH_PATH, desk: DESK_PATH } as const;
/** As etapas da pesquisa: olhar as cartelas, pensar diante do relógio e do esqueleto, e escrever. */
export type ClinicTask = keyof typeof CLINIC_PATHS;
/** De uma etapa direto à seguinte, sem voltar ao corredor (pedido do dono). */
export const CLINIC_SHORTCUTS = {
  watch: [BLISTER_PATH.at(-1)!, WATCH_PATH.at(-1)!],
  desk: [WATCH_PATH.at(-1)!, { x: 45, depth: 168 }, { x: 78, depth: 160 }, { x: 93, depth: 142 }, DESK_PATH.at(-1)!],
} satisfies Partial<Record<ClinicTask, FloorPoint[]>>;

/** Cápsulas caídas no chão, só de enfeite: embaixo da maca, junto da beirada da frente. `x`: a partir do meio do módulo. */
export const PILLS_ON_FLOOR = [
  { x: GURNEY_X - 11, depth: 87, turn: 0.3 },
  { x: GURNEY_X + 12, depth: 86, turn: -0.2 },
] as const;

/** Lugares reserváveis, em cada módulo: o ponto do corredor em que começa o caminho até cada um. */
export const clinicSpotsOf = (modules: Modules): PlacedSpot[] => middlesOf(modules).flatMap((middle) =>
  (Object.keys(CLINIC_PATHS) as ClinicTask[]).map((kind) => ({
    kind, x: middle + CLINIC_PATHS[kind][0]!.x, depth: CLINIC_PATHS[kind][0]!.depth,
  })));
