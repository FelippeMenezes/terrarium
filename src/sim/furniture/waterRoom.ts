// A sala de tratamento de água (`water`): bomba, filtro, garrafa, bebedouro, banheiro e as peças de reposição.

import { BACK_WALL, CM, MODULE_WIDTH, WALL_WIDTH } from '../aquarium/map.ts';
import type { Activity } from '../types.ts';
import { WATER } from './installations.ts';
import { type BySize, middlesOf, type Modules } from './modules.ts';
import type { PlacedSpot } from './spots.ts';

/**
 * Onde ficam os dois Reds de cada estação: o do filtro, com a prancheta, e o do registro, com as mãos no volante.
 * O x é a partir do meio do filtro e do eixo do volante: se eles mudam de lugar, quem trabalha neles vai junto.
 */
export const WATER_POSTS = {
  /** Na frente da torre, e não ao lado dela (pedido do dono). */
  filter: { x: 0, depth: 138 },
  /** Sempre pelo lado direito do volante (pedido do dono). */
  valve: { x: 36 },
};

/** Onde se bebe: ao lado da bacia, de perfil para o vidro. O x é a partir do meio dela. */
export const FOUNTAIN_POST = { x: -25 };

/** Do meio da torre do filtro até cada perna, e até a ponta das travessas, que passam delas. */
const TOWER_LEG = 33;

/** Meia largura da torre do filtro, com as travessas. */
export const TOWER_HALF = TOWER_LEG + 9;

const PUMP_HALF = 5.6 * CM;
const BOTTLE_RADIUS = 3.1 * CM;

/**
 * Tudo o mais à esquerda possível do módulo, um objeto depois do outro, a partir da parede (pedido do dono, primeiro na
 * sala pequena e depois nas três). Quem limita não são os objetos, e sim os Reds: um cabe entre o volante e a torre, e
 * outro, entre ela e a bacia. A base da bomba passa 1,5 de cada lado dela.
 */
const PUMP_X = WALL_WIDTH - MODULE_WIDTH / 2 + PUMP_HALF + 3.5;
const FILTER_X = PUMP_X + WATER_POSTS.valve.x + 21.5 + TOWER_HALF;
const BOTTLE_X = FILTER_X + TOWER_HALF + 10 - FOUNTAIN_POST.x;

/** Bomba preta de aquário grande, de 11,2 x 8,8 x 8 cm. `bottom`: do chão até a base dela. */
const PUMP = { x: PUMP_X, bottom: 80, halfWidth: PUMP_HALF, halfDepth: 4 * CM, height: 8.8 * CM, depth: BACK_WALL - 4 * CM };

/** Garrafa de água de 500 ml, em pé: a água já tratada. */
const BOTTLE = { x: BOTTLE_X, radius: BOTTLE_RADIUS, height: 20 * CM, depth: 196 };

/**
 * Sala de tratamento de água: uma estação por módulo, igual nos três tamanhos de sala, com objetos de casa no tamanho
 * real. A água segue da esquerda para a direita: a bomba a leva ao filtro, e dele ela entra no alto da garrafa, de onde
 * sobe para os canos do teto. `x`: a partir do meio do módulo; `depth`: do vidro até o meio do objeto.
 */
export const STATION = {
  /** Empurra a água suja para o filtro. Fica no alto, presa na parede do fundo, logo abaixo do cano de água do teto. */
  pump: PUMP,
  /**
   * Garrafa PET de 500 ml, sem o fundo e de cabeça para baixo, em uma torre de palitos de picolé. `leg`: até cada
   * perna. As duas mangueiras passam pela frente dele (pedido do dono).
   */
  filter: {
    x: FILTER_X, radius: 3.25 * CM, leg: TOWER_LEG, rail: 70, top: 154, depth: 198,
  },
  /**
   * Registro de latão, no cano que sobe até a bomba. `height`: do chão ao eixo do volante, de 5 cm; `front`: profundidade
   * do volante, que é também a de quem o gira: à frente da bomba, senão ele bateria a cabeça nela.
   */
  valve: { x: PUMP.x, height: 58, radius: 2.5 * CM, front: 156, depth: 175 },
  bottle: BOTTLE,
  /**
   * Tubo de caneta que sai da base da garrafa, à altura `bottom`, e sobe ao lado dela até o cano do teto. Quase encosta
   * nela, para caber o banheiro.
   */
  riser: { x: BOTTLE_X + BOTTLE_RADIUS + WATER.joint + 2, bottom: 12 },
  /**
   * Cano de PVC da casa, de 25 mm, o de água fria: sai da parede rente ao chão, à altura `height`, faz uma curva e sobe
   * até a base da bomba. É por ele que a água suja chega.
   */
  inlet: { x: PUMP.x, height: 17, radius: 1.25 * CM },
};

/** Lugares de trabalho da sala de água, em cada módulo: um no filtro e outro no registro. */
export const stationSpotsOf = (modules: Modules): PlacedSpot[] => {
  const { filter, valve } = WATER_POSTS;
  return middlesOf(modules).flatMap((middle): PlacedSpot[] => [
    { kind: 'filter', x: middle + STATION.filter.x + filter.x, depth: filter.depth },
    { kind: 'valve', x: middle + STATION.valve.x + valve.x, depth: STATION.valve.front },
  ]);
};

/**
 * Bebedouro na frente de cada garrafa, embaixo do rótulo (pedido do dono). A bacia é uma tampa igual à da garrafa, de 3 cm,
 * virada para cima, presa direto na garrafa, sem pé; o bico, a ponta de uma caneta; e o botão, uma tachinha. `height`: do
 * chão até embaixo da bacia. `nozzle`: o bico, a partir do meio dela, e quanto passa da borda. A água sobe até `apex`,
 * onde fica a boca de quem bebe, e cai em `land`.
 */
export const FOUNTAIN = {
  radius: 1.5 * CM, height: 35, tall: 1.65 * CM,
  depth: BOTTLE.depth - BOTTLE.radius - 1.5 * CM + 1,
  nozzle: { x: 8, up: 3 }, apex: 57, land: -6,
};

/** Bebedouros de uma sala, a partir do meio dela. Não é lugar de trabalho: por isso não está em `workSpotsOf`. */
export const drinkSpotsOf = (activity: Activity, modules: Modules): PlacedSpot[] =>
  activity === 'water'
    ? middlesOf(modules).map((middle) => ({
        kind: 'fountain',
        x: middle + BOTTLE.x + FOUNTAIN_POST.x,
        depth: FOUNTAIN.depth,
      }))
    : [];

/** Do meio do banheiro até o cano dele. */
const TOILET_PIPE = 35;

/**
 * Banheiros (pedido do dono), um por módulo, à direita da garrafa de água, encostados na parede do fundo e o mais perto da
 * lateral que o cano deles deixa: uma garrafa igual à de água, com uma porta recortada nela mesma, que corre em volta.
 * `x`: a partir do meio do módulo.
 */
export const TOILET = {
  x: MODULE_WIDTH / 2 - WALL_WIDTH - 3 - WATER.joint - TOILET_PIPE,
  depth: 214, radius: BOTTLE.radius, height: BOTTLE.height,
  /** Vão da porta: metade da largura e altura. */
  door: { half: 21, height: 94 },
  /** Onde se para para abrir a porta. */
  front: 164,
  /**
   * A placa azul da porta, com as duas figuras: um pouco acima da altura do bebedouro, e da largura dele (pedido do
   * dono). `height`: do chão ao meio dela.
   */
  sign: { height: FOUNTAIN.height + FOUNTAIN.tall / 2 + 14, half: FOUNTAIN.radius, tall: FOUNTAIN.radius * 0.61 },
  /**
   * Onde o Red se senta, de lado, virado para a esquerda. Não há privada: só a pose usa estas medidas. `x`: a partir do
   * meio da garrafa.
   */
  seat: { x: 10, height: 2.2 * CM },
  /**
   * O cano: sai do principal, desce pela parede do fundo a esta distância do meio da garrafa e entra nela na metade da
   * altura.
   */
  pipe: { x: TOILET_PIPE, height: BOTTLE.height / 2 },
};

/** Como `drinkSpotsOf`: não é lugar de trabalho. */
export const toiletSpotsOf = (activity: Activity, modules: Modules): PlacedSpot[] =>
  activity === 'water'
    ? middlesOf(modules).map((middle) => ({ kind: 'toilet', x: middle + TOILET.x, depth: TOILET.front }))
    : [];

/**
 * Peças de reposição do encanamento, só de enfeite, nas três salas (pedido do dono): tubos de caneta vazios,
 * apoiados na parede, e, no chão, tampas azuis (em curva e retas) e sprinklers deitados. Os tubos ficam na
 * parede da esquerda, à frente da bomba, porque no canto do fundo ela os esconderia. Nada fica onde se caminha
 * (FREE_DEPTH) nem na linha de quem vai trabalhar ou beber (há um teste).
 * `turn`: o giro, em radianos; nos tubos, a inclinação para a esquerda.
 */
export const SPARE_TUBE = { length: 14 * CM };

/** Um tubo com a outra ponta apoiada na parede da esquerda. `foot`: dela até o pé dele, contada do meio da parede. */
const leaningTube = (foot: number, depth: number): SparePart => ({
  kind: 'tube', x: foot - MODULE_WIDTH / 2, depth, turn: Math.asin((foot - WALL_WIDTH - WATER.pipe * 1.2) / SPARE_TUBE.length),
});

/** `tube`: apoiado na parede da esquerda; `tubeBack`, na do fundo. */
export const PART_KINDS = ['elbow', 'elbowFlat', 'joint', 'sprinkler', 'tube', 'tubeBack'] as const;

/** Uma peça solta no chão. */
interface SparePart { kind: (typeof PART_KINDS)[number]; x: number; depth: number; turn: number }

/**
 * As de um módulo, a partir do meio dele. No primeiro, os dois tubos se apoiam na parede da esquerda; nos outros, que não
 * a têm, na do fundo, no vão entre o banheiro vizinho e a bomba (pedido do dono).
 */
const MODULE_PARTS: SparePart[] = [
  leaningTube(44, 140),
  leaningTube(55, 162),
  { kind: 'tubeBack', x: -208, depth: 210, turn: 0.03 },
  { kind: 'tubeBack', x: -189, depth: 203, turn: -0.05 },
  { kind: 'elbow', x: -132, depth: 126, turn: 0.35 },
  { kind: 'elbowFlat', x: -156, depth: 120, turn: 0.5 },
  { kind: 'sprinkler', x: -114, depth: 136, turn: -0.2 },
  { kind: 'joint', x: -50, depth: 127, turn: 0.3 },
];

const sparePartsOf = (modules: Modules) => middlesOf(modules).flatMap((middle, i) => (
  MODULE_PARTS.filter(({ kind }) => kind !== (i === 0 ? 'tubeBack' : 'tube')).map((part) => ({ ...part, x: middle + part.x }))));

/** Todas as peças soltas, por tamanho de sala. */
export const SPARE_PARTS: BySize<SparePart[]> = { 1: sparePartsOf(1), 2: sparePartsOf(2), 3: sparePartsOf(3) };
