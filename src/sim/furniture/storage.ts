// O depósito (`storage`): onde vão ficar os itens dos Reds. Por enquanto está tudo vazio: quais itens existem e o que fazem,
// o dono ainda vai definir. Roupas, armas e bugigangas já têm o seu móvel, feito de
// um objeto de tamanho normal; os pets ainda não.

import { CM, MODULE_WIDTH, WALL_WIDTH } from '../aquarium/map.ts';
import { type FloorPoint, MATCHBOX, SERVED_PATHS, STOOL_PATHS, type StoolKind } from './kitchen.ts';
import { middlesOf, type Modules } from './modules.ts';
import type { PlacedSpot } from './spots.ts';

/** Do meio do módulo até a parede, na sala pequena. Os módulos são iguais, e por isso vale para todas. */
const INNER = MODULE_WIDTH / 2 - WALL_WIDTH;
/** Folga entre um móvel e a parede lateral. */
const SNUG = 2;

const DRAWERS_HALF = 1.5 * MATCHBOX.width;
const DRAWERS_X = -INNER + SNUG + DRAWERS_HALF;
const TIN_HALF = 3 * CM;
/** Entre uma latinha e a outra. */
const TIN_GAP = 1.6;
const PILLS_HALF = 7.5 * CM;
const PILLS_X = INNER - SNUG - PILLS_HALF;
/** Camadas de caixas de fósforo do gaveteiro. */
const ROWS = 4;
/** Medidas de verdade dos blocos de montar: de um pino ao outro, a altura do bloco e a da placa. */
const STUD = 0.8 * CM;
const BLOCK = 0.96 * CM;
const PLATE = 0.32 * CM;
/** A mesa: 12 por 6 pinos (9,6 x 4,8 cm), com quatro blocos de altura e uma placa por cima. */
const DESK = { halfWidth: 6 * STUD, halfDepth: 3 * STUD, height: 4 * BLOCK + PLATE };

/** O meio da cadeira. Entre ela e a mesa passa um Red. */
const CHAIR = { x: INNER - 7 * STUD, depth: 156, turn: 0.35 };
/** Um ponto à frente da cadeira, para onde ela está virada. */
const beforeChair = (distance: number): FloorPoint =>
  ({ x: CHAIR.x - Math.sin(CHAIR.turn) * distance, depth: CHAIR.depth - Math.cos(CHAIR.turn) * distance });

/** Os móveis de um módulo. `x`: a partir do meio dele; `y`, do piso; `depth`, do vidro. `deep`: quanto sai da parede do fundo. */
export const STORAGE = {
  /** Roupas: gaveteiro de caixas de fósforo de cozinha, com a ponta para o vidro. Cada gaveta é a da própria caixa. `used`: a que os Reds abrem. */
  drawers: { x: DRAWERS_X, halfWidth: DRAWERS_HALF, rows: ROWS, height: ROWS * MATCHBOX.height, deep: MATCHBOX.length, used: { column: 1, row: 3 } },
  /** Armas: duas latas de sardinha pequenas (9,4 x 6 x 2,1 cm) em pé, como um armário de aço. `lid`: a tampa, que é a porta. Os Reds abrem a da direita. */
  tins: { x: DRAWERS_X + DRAWERS_HALF + 8 + 2 * TIN_HALF + TIN_GAP / 2, gap: TIN_GAP, halfWidth: TIN_HALF, height: 9.4 * CM, deep: 2.1 * CM, lid: 0.8 * CM },
  /** Bugigangas: três porta-comprimidos semanais (15 x 3,4 x 2,4 cm), um em cima do outro, no chão, encostados na parede. `used`: a tampinha que os Reds abrem. */
  pills: { x: PILLS_X, halfWidth: PILLS_HALF, strip: 3.4 * CM, strips: 3, deep: 2.4 * CM, used: { column: 1, row: 2 } },
  /**
   * Escritório: mesa de blocos de montar, diante dos porta-comprimidos. No módulo da ponta, a lateral encosta na parede da
   * direita, junto da porta. `depth`: do vidro até o meio dela.
   */
  desk: { ...DESK, x: INNER - DESK.halfWidth, depth: 106 },
  /** Cadeira de palitos de picolé cortados, atrás da mesa, de frente para o vidro e um pouco virada (`turn`; em 0, ela fica de costas). `reach`: do meio até a quina; `seat`: a altura do assento. */
  chair: { x: CHAIR.x, depth: CHAIR.depth, turn: Math.PI + CHAIR.turn, reach: 18, height: 62, seat: 23 },
  /** O papel em que se escreve, um pedaço de folha de caderno, em cima dos pinos da mesa. `half`: metade da largura e da fundura. */
  paper: { ...beforeChair(43), half: [9, 6.5], height: DESK.height + 0.17 * CM },
  /** Painel perfurado de oficina, com um furo a cada 2,56 cm (o de verdade tem 2,54): assim, 18 furos dão um módulo exato. */
  peg: MODULE_WIDTH / 18,
  /** Ganchos do painel, ainda sem nada: um a cada dois furos. */
  hooks: { y: 6.5 * (MODULE_WIDTH / 18), first: -7 * (MODULE_WIDTH / 18), count: 5, reach: 24 },
};

/**
 * Por onde se chega à cadeira e se sai dela: do corredor, pelo lado esquerdo da mesa, até ficar entre as duas. O último ponto é
 * onde ficam os pés de quem se senta.
 */
export const DESK_PATH: FloorPoint[] = [{ x: 70, depth: 108 }, { x: 75, depth: 134 }, beforeChair(21)];

/**
 * Onde fica cada Red, a partir do meio do módulo. Diante dos móveis, ele fica um pouco de lado: a gaveta e a porta se abrem sem
 * bater nele, e o jogador vê o que ele faz. À mesa, é o ponto do corredor em que começa o caminho até a cadeira.
 */
export const STORAGE_POSTS = {
  drawer: { x: DRAWERS_X + 27, depth: 160 },
  tin: { x: -20, depth: 197 },
  pills: { x: 44, depth: 204 },
  desk: DESK_PATH[0]!,
} as const;
/** As tarefas do depósito. Cada uma tem o seu lugar. */
export type StorageTask = keyof typeof STORAGE_POSTS;

/** Dos porta-comprimidos direto à cadeira, por trás da mesa, sem voltar à frente da sala (pedido do dono). */
export const PILLS_TO_DESK: FloorPoint[] = [STORAGE_POSTS.pills, { x: 78, depth: 160 }, { x: 93, depth: 142 }, DESK_PATH.at(-1)!];

/** Lugares reserváveis do depósito, em cada módulo. */
export const storageSpotsOf = (modules: Modules): PlacedSpot[] => middlesOf(modules).flatMap((middle) =>
  (Object.keys(STORAGE_POSTS) as StorageTask[]).map((kind) => ({
    kind, x: middle + STORAGE_POSTS[kind].x, depth: STORAGE_POSTS[kind].depth,
  })));

/** Uma cadeira em que se chega contornando a mesa: as da cozinha ou a do depósito. */
export type SeatKind = StoolKind | 'desk';
/** Por onde se sai de cada uma. */
export const SEAT_PATHS: Record<SeatKind, FloorPoint[]> = { ...STOOL_PATHS, desk: DESK_PATH };
/** Por onde se chega a cada uma direto do móvel anterior: do buffet ou dos porta-comprimidos. */
export const ARRIVAL_PATHS: Record<SeatKind, FloorPoint[]> = { ...SERVED_PATHS, desk: PILLS_TO_DESK };
