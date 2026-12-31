// A cozinha (`cook`): geladeira, sanduicheira, buffet, mesa com cadeiras e os enfeites da parede.

import { BACK_WALL, CM, MODULE_WIDTH, WALL_WIDTH } from '../aquarium/map.ts';
import type { Activity } from '../types.ts';
import { POWER } from './installations.ts';
import { middlesOf, type Modules } from './modules.ts';
import type { PlacedSpot, SpotKind } from './spots.ts';

/** Caixa de fósforos de cozinha. O comprimento é a largura da bancada do buffet (pedido do dono): uma caixa por fileira. */
export const MATCHBOX = { length: 7.5 * CM, width: 3.5 * CM, height: 1.5 * CM };

/** Folga entre o que fica encostado na cozinha: a porta da geladeira, ao girar, passa 1 unidade da largura dela. */
const SNUG = 2.5;
const FRIDGE_HALF = 4.1 * CM;
const STOVE_HALF = 6.3 * CM;
const BUFFET_HALF = MATCHBOX.length / 2;

/** Tudo o mais à esquerda possível do módulo, um objeto depois do outro, a partir da parede (pedido do dono). */
const FRIDGE_X = WALL_WIDTH - MODULE_WIDTH / 2 + 1 + FRIDGE_HALF;

/** O mesmo, da sanduicheira, encostada na geladeira. */
export const STOVE_X = FRIDGE_X + FRIDGE_HALF + SNUG + STOVE_HALF;

/** O fio da sanduicheira sobe entre ela e o buffet. */
const BUFFET_X = STOVE_X + STOVE_HALF + SNUG + POWER.wire + 1 + BUFFET_HALF;

/**
 * Cozinha: uma estação por módulo. À esquerda, a geladeira; no meio, a sanduicheira aberta, que serve de chapa; à
 * direita, o buffet. `x`: a partir do meio do módulo; `depth`: do vidro até o meio do objeto.
 */
export const KITCHEN = {
  /**
   * Mini cooler vermelho. O de verdade tem 25,5 cm (30 com a alça), mais que os 22 cm da sala: este tem
   * 13,8 cm (16,3 com a alça), e é um pouco mais estreito, para o buffet caber. A dobradiça fica à esquerda, na quina
   * da frente da porta: encostada na parede como ela está, a porta não teria como girar pela de trás.
   */
  fridge: {
    x: FRIDGE_X,
    halfWidth: FRIDGE_HALF,
    height: 13.8 * CM,
    handle: 2.5 * CM,
    halfDepth: 4.4 * CM,
    depth: 204,
    door: 1.4 * CM,
  },
  /** Sanduicheira de um pão só, de 12,6 cm. `height`: a chapa, onde se cozinha; `lid`: o alto da tampa aberta. */
  stove: { x: STOVE_X, halfWidth: STOVE_HALF, height: 4.4 * CM, lid: 13.7 * CM, front: 150, back: 242, handle: 16 },
  /** Do lado da sanduicheira até o fio dela. */
  cord: SNUG,
  /**
   * Plaquinha com a marca, no meio da frente da sanduicheira, embaixo da alça. `half`: metade da largura; a altura sai
   * de `ratio`.
   */
  badge: { ratio: 4.4, y: 13, half: 24 },
  /** Frigideira de 4 cm. Fica sempre na chapa, no lugar em que se cozinha (pedido do dono). `x` e `depth`: o fundo dela. */
  pan: { radius: 2 * CM, x: STOVE_X + 30.7, depth: 167.4 },
  /**
   * Bancada do buffet, de 7,5 x 7 cm: caixas de fósforo deitadas, em 3 camadas de 2, uma atrás da outra, encostadas na
   * parede do fundo (pedido do dono), logo depois do fio da sanduicheira.
   */
  buffet: {
    x: BUFFET_X,
    halfWidth: BUFFET_HALF,
    height: 3 * MATCHBOX.height,
    depth: BACK_WALL - 1 - MATCHBOX.width,
    halfDepth: MATCHBOX.width,
  },
  /** A travessa em que se põe a comida pronta, a partir do meio do balcão. */
  dish: { x: 16, depth: -MATCHBOX.width / 2, radius: 1.5 * CM },
  /** Relógio de pulso sem a pulseira, na parede: caixa de 4,5 cm. `dial`: o mostrador, em relação a ela. Só enfeite. */
  watch: { y: 2 * 6.5 * CM, radius: 2.25 * CM, thick: 1.1 * CM, dial: 0.76 },
  /** Calendário de ímã, de 5 x 6,5 cm. `half` e `tall`: metade da largura e da altura. */
  calendar: { y: 2 * 6.5 * CM, half: 2.5 * CM, tall: 3.25 * CM, thick: 0.3 * CM },
  /**
   * Prateleiras: dois pedaços de régua de madeira, de 9,2 x 3 cm, com comidas cruas em cima, só de enfeite.
   * `low` e `high`: a altura de cada uma. A de baixo passa por cima da comida do buffet.
   */
  shelves: { low: 95, high: 129, half: 4.6 * CM, deep: 3 * CM, thick: 0.3 * CM },
};

/**
 * Mesa e cadeiras da cozinha, uma vez por módulo, à direita do buffet. Na sala pequena, ficam junto à
 * parede da direita, logo depois da porta; nas outras, também antes da geladeira do módulo seguinte.
 */
export const DINER = {
  /** Carretel de linha de madeira, em pé, de 4,5 cm. `x`: a partir do meio do módulo; `depth`: do vidro até o meio dele. */
  table: { x: 148, depth: 152, radius: 2.25 * CM, height: 4.4 * CM },
  /**
   * Rolha de vinho cortada ao meio, em pé. `apart`: do meio da mesa ao meio dela; `ahead`: quanto à frente dela ficam os
   * pés de quem se senta. `turn`: quanto cada uma foge, para a esquerda, da linha que vai do vidro ao fundo, em radianos.
   * Desencontradas, para quem está na da frente não esconder o outro.
   */
  stool: { apart: 50, ahead: 2.4 * CM, radius: 1.2 * CM, height: 2.4 * CM, turn: { stoolFront: 0.7, stoolBack: 0 } },
};

export type StoolKind = keyof typeof DINER.stool.turn;

/** As duas cadeiras de cada mesa: a da frente, junto ao vidro, e a de trás. */
export const STOOLS: StoolKind[] = ['stoolFront', 'stoolBack'];

/** Este lugar é uma cadeira? */
export const isStool = (spot: SpotKind | null): spot is StoolKind => spot === 'stoolFront' || spot === 'stoolBack';

/** Um ponto do chão, a partir do meio do módulo e do vidro. */
export interface FloorPoint { x: number; depth: number }

/** Um ponto entre a mesa e a cadeira, a tantas unidades do meio da mesa. `stoolFront` fica do lado do vidro. */
const fromTable = (kind: StoolKind, distance: number): FloorPoint => {
  const { table, stool: { turn } } = DINER;
  return {
    x: table.x - Math.sin(turn[kind]) * distance,
    depth: table.depth + (kind === 'stoolFront' ? -1 : 1) * Math.cos(turn[kind]) * distance,
  };
};

/** Onde fica o meio de uma cadeira. */
export const stoolAt = (kind: StoolKind): FloorPoint => fromTable(kind, DINER.stool.apart);

/**
 * Por onde se sai da cadeira, contornando a mesa: de onde os pés ficam, entre a cadeira e a mesa, até o caminho comum da
 * sala, que é o primeiro ponto. O primeiro `x` é diferente em cada uma, porque é ele que diz se o lugar está reservado.
 */
export const STOOL_PATHS: Record<StoolKind, FloorPoint[]> = {
  stoolFront: [{ x: 140, depth: 100 }, fromTable('stoolFront', DINER.stool.apart - DINER.stool.ahead)],
  stoolBack: [
    { x: 96, depth: 134 }, { x: 118, depth: 158 }, { x: 128, depth: 181 },
    fromTable('stoolBack', DINER.stool.apart - DINER.stool.ahead),
  ],
};

/** Distância entre dois pontos do chão. */
export const gap = (a: FloorPoint, b: FloorPoint) => Math.hypot(b.x - a.x, b.depth - a.depth);

/** Comprimento de um caminho feito de trechos retos. */
export const pathLength = (path: FloorPoint[]): number => path.slice(1).reduce((sum, point, i) => sum + gap(path[i]!, point), 0);

/** O ponto a esta distância do começo do caminho. */
export function pointAlong(path: FloorPoint[], distance: number): FloorPoint {
  let left = distance;
  for (let i = 1; i < path.length; i++) {
    const [from, to] = [path[i - 1]!, path[i]!];
    const length = gap(from, to);
    if (left <= length)
      return {
        x: from.x + (to.x - from.x) * (left / length),
        depth: from.depth + (to.depth - from.depth) * (left / length),
      };
    left -= length;
  }
  return path[path.length - 1]!;
}

/** Este ambiente tem mesa para comer? */
export const hasDiner = (activity: Activity) => activity === 'cook';

/** Largura do azulejo da cozinha. Um deles fica centrado no meio da sala: ver metro, em rooms.glsl. */
const KITCHEN_TILE = 24 * CM;

type WallThing = 'watch' | 'calendar' | 'shelves';

/** O que enfeita a parede em cima de cada buffet, da esquerda para a direita (escolha do dono). */
const WALL_THINGS: Record<Modules, WallThing[]> = { 1: ['watch'], 2: ['calendar', 'watch'], 3: ['calendar', 'watch', 'shelves'] };

/** Cada enfeite fica no encontro de quatro azulejos mais perto do buffet, e eles não seguem os módulos. */
export const wallThingsOf = (modules: Modules): { kind: WallThing; x: number }[] =>
  middlesOf(modules).map((middle, i) => ({
    kind: WALL_THINGS[modules][i]!,
    x: (Math.round((middle + KITCHEN.buffet.x) / KITCHEN_TILE - 0.5) + 0.5) * KITCHEN_TILE,
  }));

/** Saleiro ou pimenteiro entre uma estação e a outra: 1 na sala média e 2 na maior. Só enfeite. */
export const SHAKER = { radius: 2 * CM, height: 9 * CM, depth: 216 };

/** Onde ficam o saleiro e o pimenteiro: a partir do segundo módulo. */
export const shakersOf = (modules: Modules): number[] => middlesOf(modules).slice(1).map((middle) => middle - MODULE_WIDTH / 2);

/** Onde fica cada Red da cozinha. O da geladeira fica fora do caminho da porta. */
export const KITCHEN_POSTS = {
  fridge: { x: FRIDGE_X + 48, depth: 134 },
  stove: { x: STOVE_X + 2, depth: 118 },
  buffet: { x: BUFFET_X + 4.7, depth: 160.5 },
} as const;

/**
 * Quem vem comer se serve pelo lado direito do buffet, entre ele e a mesa: assim nunca disputa lugar com quem cozinha, que
 * usa a frente (pedido do dono). `x`: a partir do meio do módulo. `reach`: até a comida que pega, na beirada da travessa em
 * que os cozinheiros servem.
 */
export const BUFFET_SIDE = { x: BUFFET_X + 58, depth: 185.2, reach: { x: BUFFET_X + 21, depth: BACK_WALL - 1 - MATCHBOX.width * 1.5 } };

/** Do lado do buffet direto até cada cadeira, com a comida na mão, sem voltar à frente da sala (pedido do dono). */
export const SERVED_PATHS: Record<StoolKind, FloorPoint[]> = {
  stoolFront: [BUFFET_SIDE, { x: 104, depth: 150 }, STOOL_PATHS.stoolFront.at(-1)!],
  stoolBack: [BUFFET_SIDE, { x: 128, depth: 181 }, STOOL_PATHS.stoolBack.at(-1)!],
};

/** As três estações, na ordem em que quem cozinha passa por elas. */
const COOKING_KINDS = ['fridge', 'stove', 'buffet'] as const;

/** Lugares reserváveis da cozinha, em cada módulo: os três de quem cozinha, o lado do buffet e as duas cadeiras de quem come. */
export const kitchenSpotsOf = (modules: Modules): PlacedSpot[] => middlesOf(modules).flatMap((middle) => [
  ...COOKING_KINDS.map((kind) => ({ kind, x: middle + KITCHEN_POSTS[kind].x, depth: KITCHEN_POSTS[kind].depth })),
  { kind: 'buffetSide' as const, x: middle + BUFFET_SIDE.x, depth: BUFFET_SIDE.depth },
  // A cadeira é reservada pelo ponto em que, ao sair dela, se volta ao corredor da sala.
  ...STOOLS.map((kind) => ({ kind, x: middle + STOOL_PATHS[kind][0]!.x, depth: STOOL_PATHS[kind][0]!.depth })),
]);
