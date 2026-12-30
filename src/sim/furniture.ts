import { BACK_WALL, CM, DOOR_DEPTH, MODULE_WIDTH, WALL_WIDTH } from './map.ts';
import type { Activity } from './types.ts';

// O tamanho e o lugar de cada móvel, em cada tamanho de sala. A simulação (camas e obstáculos),
// a luz dos Reds e a ferramenta que gera a arte (tools/bake) leem este mesmo arquivo.
// Tudo em `x` a partir do meio da sala. Mudou algo? Rode "npm run bake:rooms".

/** Ambientes que já existem. Para criar outro, comece por aqui. */
export const ROOMS: Activity[] = ['sleep', 'idle', 'generate', 'glass', 'water', 'cook'];

/** Quantos módulos vizinhos e iguais formam a sala. */
export type Modules = 1 | 2 | 3;
type BySize<T> = Record<Modules, T>;

/**
 * Caixa de smartphone, no tamanho real: 16 x 8,7 x 2,6 cm. Cada uma dá um beliche: o fundo é a
 * cama de baixo, e a tampa, a de cima.
 */
export const PHONE_BOX = { length: 16 * CM, width: 8.7 * CM, height: 2.6 * CM };

/**
 * Os beliches ficam com a ponta virada para o vidro: o primeiro encostado na parede lateral, e
 * os outros com um vão entre eles, por onde um Red passa. No meio da parede do fundo, o armário.
 */
export const DORMITORY: BySize<{ bunks: number[]; stamps?: number; photo?: number }> = {
  1: { bunks: [-126, 126] },
  2: { bunks: [-324, -145, 145, 324], stamps: -232, photo: 232 },
  3: { bunks: [-522, -346, -172, 172, 346, 522], stamps: -434, photo: 434 },
};

/**
 * Onde ficam os furos do canudo de ar (AIR). No quarto, em cima de cada beliche; nas outras salas,
 * nos mesmos lugares, para o encanamento ser igual no aquário todo.
 */
export const airHolesOf = (modules: Modules): number[] => DORMITORY[modules].bunks;

const BED_DEPTH = 173;
/** Medidas de um beliche. Em profundidade: a ponta da frente, o meio e onde se fica de pé. */
export const BUNK = {
  depth: BED_DEPTH,
  front: BED_DEPTH - PHONE_BOX.length / 2,
  standing: 88,
  /** Onde fica o quadril de quem está deitado. */
  hip: 159,
  /** Altura do colchão de baixo, e quanto o de cima está acima dele. */
  height: 22,
  rise: 95,
  /** Meio da escada, a partir do meio do beliche. Fica do lado do meio da sala: ver ladderSide. */
  ladder: 30,
  /** Degraus até a cama de cima. O último fica na altura `rise`. */
  rungs: 7,
  /** Do meio até a beirada: do lado da parede, com os lápis; do outro, com a escada. */
  halfWidth: 43,
  ladderReach: 50,
};

/**
 * Armário do quarto, onde os Reds trocam de roupa: encostado no meio da parede do fundo e feito de caixas de creme dental
 * achatadas. As duas portas abrem para fora. Medidas a partir do meio da sala, do piso e, em `reach` e `clear`, do vidro.
 */
export const CLOSET = {
  halfWidth: PHONE_BOX.width / 2, height: PHONE_BOX.length, deep: 5 * CM,
  /** Grossura de cada caixa achatada, uns 3 mm: a mesma nas portas e no resto. */
  thick: PHONE_BOX.height / 8,
  /** Puxador, uma cabeça de alfinete: distância da ponta da folha, altura e quanto sai dela. */
  knob: { inset: 4, height: 54, radius: 2, out: 4.5 },
  /** Onde o Red alcança os puxadores, e onde fica com as portas abertas, fora do caminho delas. */
  reach: BACK_WALL - 5 * CM - 24,
  clear: BACK_WALL - 5 * CM - 56,
};
export const hasCloset = (activity: Activity) => activity === 'sleep';

/**
 * Canos de ar, iguais em todas as salas: canudos dobráveis, no tamanho real. O principal segue a quina entre o teto e
 * a parede do fundo, de uma parede lateral à outra; dele sai outro, que termina aberto no teto
 * (AIR_OUTLET). O principal tem furos, por onde sai o ar: ver airHolesOf.
 */
export const AIR = {
  /** Raio dos canudos, de bubble tea (12 mm de grossura), e dos furos, onde caberia um de milk-shake (8 mm). */
  main: 0.6 * CM,
  hole: 0.4 * CM,
  /** Do meio do canudo principal até o teto e até a parede. */
  inset: 9,
  /** Profundidade da saída do teto. */
  middle: BACK_WALL / 2,
};
/**
 * x da saída de ar do teto. Na sala menor, o centro é da LED: a saída fica de um lado, e o sprinkler, do outro (escolha
 * do dono). O meio exato até a parede daria na escada do beliche, e quem sobe bateria a cabeça.
 */
export const AIR_OUTLET: BySize<number> = { 1: -60, 2: 0, 3: 0 };

/**
 * Eletricidade, igual em todas as salas: dois fios vermelhos por cima dos canudos de ar, pelo mesmo
 * caminho, de onde sai um ramal pelo teto até cada lâmpada de LED. Onde o fio está desencapado, aparece o cobre.
 */
export const POWER = {
  /** Raio do fio de casa, com a capa (3 mm de grossura), e do cobre de dentro. */
  wire: 0.15 * CM,
  copper: 0.09 * CM,
  /** Do meio do fio até o teto. */
  inset: 1.5,
  /** LED redonda de 10 mm, com a ponta para baixo: raio, altura e profundidade. Fica entre o vidro e a saída de ar. */
  led: { radius: 0.5 * CM, height: 1.2 * CM, depth: 70 },
};
/** Uma lâmpada no meio de cada módulo: ficam sempre simétricas, e só há uma no centro se o número for ímpar. */
export const ledsOf = (modules: Modules): number[] =>
  Array.from({ length: modules }, (_, i) => (i - (modules - 1) / 2) * MODULE_WIDTH);

/**
 * Roda de hamster de arame, de 16 cm por dentro: um Red corre em pé nela sem bater a cabeça. O eixo fica só atrás,
 * e a frente é aberta, para ele entrar. Medidas de profundidade a partir do vidro.
 */
export const WHEEL = {
  /** Do eixo até onde os pés pisam. */
  radius: 8 * CM,
  front: 122,
  width: 7 * CM,
  /** Altura do degrau: de onde se pisa, embaixo, até o chão. */
  step: 6,
  /** Arame de 3 mm nas travessas, e de 4 mm nos dois aros. */
  bar: 0.15 * CM,
  rim: 0.2 * CM,
  bars: 36,
  spokes: 6,
  /** Do meio do módulo, onde fica o carregador, até o eixo de cada uma das duas rodas. */
  spread: 95,
};
/** Onde se corre: no meio da largura da roda. */
export const WHEEL_DEPTH = WHEEL.front + WHEEL.width / 2;
/** Do eixo até a beirada de fora dos aros. */
export const WHEEL_REACH = WHEEL.radius + WHEEL.bar + WHEEL.rim;
/** Altura do eixo. */
export const WHEEL_AXLE = WHEEL.step + WHEEL.radius;

/**
 * Encanamento contra incêndio, igual em todas as salas: tubos de caneta sextavada transparente, cheios de água, emendados
 * com pedaços de tampa azul. O principal corre pela parede do fundo, embaixo do canudo de ar. De cada ramal, no teto,
 * pende um sprinkler: a tampa borrifadora de um perfume, de cabeça para baixo. Por enquanto é só visual.
 */
export const WATER = {
  /** Do meio até as faces do tubo (8 mm de grossura), e raio das emendas. */
  pipe: 0.4 * CM,
  joint: 0.55 * CM,
  /** O principal: do teto até o meio dele, e da parede do fundo até o meio dele. */
  drop: 24,
  gap: 8,
  /** Onde o ramal sobe, a partir da parede, já na frente do canudo de ar; e do teto até o meio dele. */
  rise: 21,
  inset: 7.3,
  sprinkler: {
    /** Do teto até a ponta. */
    height: 28,
    /** Anel de metal (15 mm) e botão (11 mm). */
    ring: 0.75 * CM,
    button: 0.55 * CM,
  },
};
/**
 * Onde ficam os sprinklers (escolha do dono): na sala menor, do outro lado da LED, espelhando a saída de ar; na média, um
 * entre cada LED e a saída de ar; na maior, um entre cada duas LEDs, alinhado com elas. Na média, o meio exato também
 * daria na escada do beliche. `tube`: de uma emenda do cano principal à outra. Uma caneta tem uns 14 cm.
 */
export const SPRINKLERS: BySize<{ at: number[]; depth: number; tube: number }> = {
  1: { at: [-AIR_OUTLET[1]], depth: 88, tube: 99 },
  2: { at: [-80, 80], depth: 88, tube: 80 },
  3: { at: [-MODULE_WIDTH / 2, MODULE_WIDTH / 2], depth: POWER.led.depth, tube: MODULE_WIDTH / 4 },
};

/**
 * Carregador de pilhas no meio de cada módulo, em pé, encostado na parede do fundo: recebe os fios das duas rodas.
 * Tem 7 x 11,5 x 2,8 cm, e por isso é mais alto que um Red.
 */
export const CHARGER = { brand: 'DuraVoltz', halfWidth: 3.5 * CM, height: 11.5 * CM, depth: 2.8 * CM };
/** Pilhas AA, de 14,5 x 50,5 mm. `at`: x de cada uma, a partir do meio do carregador; `bottom`: altura em que se apoiam. */
export const BATTERY = { radius: 0.725 * CM, length: 4.95 * CM, bottom: 11.5, at: [-20.7, -6.9, 6.9, 20.7] };

/** Uma pilha solta: `turn` é o quanto está virada, em radianos, se deitada. */
interface LooseBattery { x: number; depth: number; turn: number | 'standing' }
/**
 * Pilhas a mais no chão, só de enfeite (pedido do dono): na sala menor, em frente ao carregador; nas outras, entre as
 * rodas que não têm carregador no meio. Ficam além de onde se caminha (FREE_DEPTH), e por isso não são obstáculo.
 */
export const LOOSE_BATTERIES: BySize<LooseBattery[]> = {
  1: [{ x: 0, depth: 140, turn: 0.2 }],
  2: [{ x: -27, depth: 138, turn: 0.24 }, { x: 27, depth: 146, turn: -0.3 }, { x: 2, depth: 178, turn: 'standing' }],
  3: [
    { x: -MODULE_WIDTH / 2 - 27, depth: 146, turn: -0.26 }, { x: -MODULE_WIDTH / 2 + 26, depth: 138, turn: 0.2 },
    { x: MODULE_WIDTH / 2 - 14, depth: 140, turn: 0.22 }, { x: MODULE_WIDTH / 2 + 24, depth: 168, turn: 'standing' },
  ],
};

/**
 * Engrenagens no meio de cada roda, girando com ela: a creme fica presa no eixo, onde os raios se juntam, e toca o
 * pinhão de latão, em cima, no eixo de um motorzinho de brinquedo, que ao contrário serve de gerador.
 * `front`: profundidade da face da frente. Os raios passam por dentro da creme e na frente do pinhão.
 * `radius`: até o meio dos dentes, onde uma encosta na outra. A creme tem 4 cm para aparecer atrás de quem corre.
 */
export const GEARS = {
  gear: { radius: 2 * CM, teeth: 40, front: 179, thick: 10 },
  pinion: { radius: 0.5 * CM, teeth: 10, front: 184, thick: 5 },
};
/** Altura do eixo do pinhão e do motor: em cima da creme, com os dentes encaixados. */
export const PINION_HEIGHT = WHEEL_AXLE + GEARS.gear.radius + GEARS.pinion.radius;
export const MOTOR = { radius: 1.05 * CM, length: 2.5 * CM };

/** Duas rodas por módulo: 2, 4 ou 6. */
export const wheelsOf = (modules: Modules): number[] =>
  ledsOf(modules).flatMap((middle) => [middle - WHEEL.spread, middle + WHEEL.spread]);

/**
 * Sala de tratamento de água: uma estação por módulo, com objetos de casa no tamanho real. A água segue da esquerda para
 * a direita: a bombinha a leva ao filtro, e dele ela entra no alto da garrafa, de onde sobe para os canos do teto.
 * `x`: a partir do meio do módulo; `depth`: do vidro até o meio do objeto.
 */
export const STATION = {
  /** Bomba preta de aquário grande, de 11,2 x 8,8 x 8 cm, que empurra a água suja para o filtro. */
  pump: { x: -98, halfWidth: 5.6 * CM, halfDepth: 4 * CM, height: 8.8 * CM, depth: 206 },
  /** Garrafa PET de 500 ml, sem o fundo e de cabeça para baixo, em uma torre de palitos de picolé. `leg`: até cada perna. */
  filter: { x: -5, radius: 3.25 * CM, leg: 33, rail: 70, top: 154, depth: 198 },
  /** Torneira de latão na frente da garrafa. `height`: do chão ao eixo do volante, de 5 cm; `front`: profundidade do volante. */
  valve: { x: 118, height: 58, radius: 2.5 * CM, front: 132, depth: 151 },
  /** Garrafa de água de 500 ml, em pé: a água já tratada. */
  bottle: { x: 118, radius: 3.1 * CM, height: 20 * CM, depth: 196 },
  /** Tubo de caneta que sai da base da garrafa, à altura `bottom`, e sobe ao lado dela até o cano do teto. */
  riser: { x: 160, bottom: 12 },
  /**
   * Cano de PVC da casa, de 25 mm, o de água fria: sai da parede, à altura `height`, e desce no meio do topo da bomba.
   * É por ele que a água suja chega.
   */
  inlet: { x: -118, height: 126, radius: 1.25 * CM },
};
/**
 * Garrafas cheias, de reserva, entre uma estação e a outra (pedido do dono): nenhuma na sala menor, 1 na média e 2 na
 * maior. Iguais à da torneira, mas encostadas na parede do fundo. `x`: a partir da divisa entre os módulos.
 */
export const SPARE_BOTTLE = { x: 8, depth: 214 };
export const spareBottlesOf = (modules: Modules): number[] =>
  ledsOf(modules).slice(1).map((middle) => middle - MODULE_WIDTH / 2 + SPARE_BOTTLE.x);
/** Onde ficam os dois Reds de cada estação: o do filtro, com a prancheta, e o do registro, com as mãos no volante. */
export const WATER_POSTS = {
  filter: { x: -64, depth: 142 },
  valve: { x: STATION.valve.x - 36, depth: STATION.valve.front },
};

/** Caixa de fósforos de cozinha. O comprimento é a largura da bancada do buffet (pedido do dono): uma caixa por fileira. */
export const MATCHBOX = { length: 7.5 * CM, width: 3.5 * CM, height: 1.5 * CM };

/** Folga entre o que fica encostado na cozinha: a porta da geladeira, ao girar, passa 1 unidade da largura dela. */
const SNUG = 2.5;
const FRIDGE_HALF = 4.1 * CM;
const STOVE_HALF = 6.3 * CM;
const BUFFET_HALF = MATCHBOX.length / 2;
/** Tudo o mais à esquerda possível do módulo, um objeto depois do outro, a partir da parede (pedido do dono). */
const FRIDGE_X = WALL_WIDTH - MODULE_WIDTH / 2 + 1 + FRIDGE_HALF;
const STOVE_X = FRIDGE_X + FRIDGE_HALF + SNUG + STOVE_HALF;
/** O fio da sanduicheira sobe entre ela e o buffet. */
const BUFFET_X = STOVE_X + STOVE_HALF + SNUG + POWER.wire + 1 + BUFFET_HALF;

/**
 * Exaustor de 4 cm, do tamanho de uma ventoinha pequena de computador, em todas as salas, menos as de vidro (pedido do
 * dono): um em cada parede lateral, em cima da porta; na cozinha, também um por módulo, na parede do fundo. `y`: o meio dele, que
 * na cozinha é o meio da terceira fileira de azulejos (6,5 cm cada). `frame`: moldura, em relação ao lado. Só enfeite.
 * `x` só vale nos do fundo da cozinha: em cima do meio da sanduicheira (pedido do dono).
 */
export const EXHAUST = { x: STOVE_X, y: 2.5 * 6.5 * CM, half: 2 * CM, thick: 0.8 * CM, frame: 0.1, depth: DOOR_DEPTH };
export const exhaustWalls = (activity: Activity): ('back' | 'sides')[] => (
  activity === 'glass' ? [] : activity === 'cook' ? ['back', 'sides'] : ['sides']);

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
  fridge: { x: FRIDGE_X, halfWidth: FRIDGE_HALF, height: 13.8 * CM, handle: 2.5 * CM, halfDepth: 4.4 * CM, depth: 204, door: 1.4 * CM },
  /** Sanduicheira de um pão só, de 12,6 cm. `height`: a chapa, onde se cozinha; `lid`: o alto da tampa aberta. */
  stove: { x: STOVE_X, halfWidth: STOVE_HALF, height: 4.4 * CM, lid: 13.7 * CM, front: 150, back: 242, handle: 16 },
  /** Do lado da sanduicheira até o fio dela. */
  cord: SNUG,
  /** Plaquinha com a marca, no meio da frente da sanduicheira, embaixo da alça. `half`: metade da largura; a altura sai de `ratio`. */
  badge: { ratio: 4.4, y: 13, half: 24 },
  /** Frigideira de 4 cm. Fica sempre na chapa, no lugar em que se cozinha (pedido do dono). `x` e `depth`: o fundo dela. */
  pan: { radius: 2 * CM, x: STOVE_X + 30.7, depth: 167.4 },
  /**
   * Bancada do buffet, de 7,5 x 7 cm: caixas de fósforo deitadas, em 3 camadas de 2, uma atrás da outra, encostadas na
   * parede do fundo (pedido do dono), logo depois do fio da sanduicheira.
   */
  buffet: {
    x: BUFFET_X, halfWidth: BUFFET_HALF, height: 3 * MATCHBOX.height, depth: BACK_WALL - 1 - MATCHBOX.width,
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
export const STOOLS: StoolKind[] = ['stoolFront', 'stoolBack'];
export const isStool = (spot: SpotKind | null): spot is StoolKind => spot === 'stoolFront' || spot === 'stoolBack';
interface FloorPoint { x: number; depth: number }
/** Um ponto entre a mesa e a cadeira, a tantas unidades do meio da mesa. `stoolFront` fica do lado do vidro. */
const fromTable = (kind: StoolKind, distance: number): FloorPoint => {
  const { table, stool: { turn } } = DINER;
  return {
    x: table.x - Math.sin(turn[kind]) * distance,
    depth: table.depth + (kind === 'stoolFront' ? -1 : 1) * Math.cos(turn[kind]) * distance,
  };
};
export const stoolAt = (kind: StoolKind): FloorPoint => fromTable(kind, DINER.stool.apart);
/**
 * Por onde se chega à cadeira, contornando a mesa: do ponto em que se deixa o caminho comum da sala até onde os pés ficam,
 * entre a cadeira e a mesa. O primeiro `x` é diferente em cada uma, porque é ele que diz se o lugar está reservado.
 */
export const STOOL_PATHS: Record<StoolKind, FloorPoint[]> = {
  stoolFront: [{ x: 140, depth: 100 }, fromTable('stoolFront', DINER.stool.apart - DINER.stool.ahead)],
  stoolBack: [
    { x: 96, depth: 134 }, { x: 112, depth: 160 }, { x: 122, depth: 180 },
    fromTable('stoolBack', DINER.stool.apart - DINER.stool.ahead),
  ],
};
const gap = (a: FloorPoint, b: FloorPoint) => Math.hypot(b.x - a.x, b.depth - a.depth);
export const pathLength = (path: FloorPoint[]): number => path.slice(1).reduce((sum, point, i) => sum + gap(path[i]!, point), 0);
/** O ponto a esta distância do começo do caminho. */
export function pointAlong(path: FloorPoint[], distance: number): FloorPoint {
  let left = distance;
  for (let i = 1; i < path.length; i++) {
    const [from, to] = [path[i - 1]!, path[i]!];
    const length = gap(from, to);
    if (left <= length) return { x: from.x + (to.x - from.x) * (left / length), depth: from.depth + (to.depth - from.depth) * (left / length) };
    left -= length;
  }
  return path[path.length - 1]!;
}
export const hasDiner = (activity: Activity) => activity === 'cook';
/** Largura do azulejo da cozinha. Um deles fica centrado no meio da sala: ver metro, em rooms.glsl. */
const KITCHEN_TILE = 24 * CM;
export type WallThing = 'watch' | 'calendar' | 'shelves';
/** O que enfeita a parede em cima de cada buffet, da esquerda para a direita (escolha do dono). */
const WALL_THINGS: Record<Modules, WallThing[]> = { 1: ['watch'], 2: ['calendar', 'watch'], 3: ['calendar', 'watch', 'shelves'] };
/** Cada enfeite fica no encontro de quatro azulejos mais perto do buffet, e eles não seguem os módulos. */
export const wallThingsOf = (modules: Modules): { kind: WallThing; x: number }[] =>
  ledsOf(modules).map((middle, i) => ({
    kind: WALL_THINGS[modules][i]!,
    x: (Math.round((middle + KITCHEN.buffet.x) / KITCHEN_TILE - 0.5) + 0.5) * KITCHEN_TILE,
  }));
/** Saleiro ou pimenteiro entre uma estação e a outra: 1 na sala média e 2 na maior. Só enfeite. */
export const SHAKER = { radius: 2 * CM, height: 9 * CM, depth: 216 };
export const shakersOf = (modules: Modules): number[] => ledsOf(modules).slice(1).map((middle) => middle - MODULE_WIDTH / 2);
/** Onde fica cada Red da cozinha. O da geladeira fica fora do caminho da porta. */
export const KITCHEN_POSTS = {
  fridge: { x: FRIDGE_X + 48, depth: 134 },
  stove: { x: STOVE_X + 2, depth: 118 },
  buffet: { x: BUFFET_X + 4.7, depth: 160.5 },
} as const;
const KITCHEN_KINDS = ['fridge', 'stove', 'buffet'] as const;

/** Lugares reserváveis de uma sala (os de trabalho e os da cozinha), a partir do meio dela, e a profundidade de cada um. */
export function workSpotsOf(activity: Activity, modules: Modules): (Spot & { depth: number })[] {
  if (activity === 'generate') return wheelsOf(modules).map((x) => ({ kind: 'wheel', x, depth: WHEEL_DEPTH }));
  if (activity === 'cook') {
    return ledsOf(modules).flatMap((middle) => [
      ...KITCHEN_KINDS.map((kind) => ({ kind, x: middle + KITCHEN_POSTS[kind].x, depth: KITCHEN_POSTS[kind].depth })),
      ...STOOLS.map((kind) => ({ kind, x: middle + STOOL_PATHS[kind][0]!.x, depth: STOOL_PATHS[kind][0]!.depth })),
    ]);
  }
  if (activity !== 'water') return [];
  return ledsOf(modules).flatMap((middle) => (['filter', 'valve'] as const)
    .map((kind) => ({ kind, x: middle + WATER_POSTS[kind].x, depth: WATER_POSTS[kind].depth })));
}

/** Para que lado do beliche fica a escada: 1 = direita, -1 = esquerda. `x`: a partir do meio da sala. */
export const ladderSide = (x: number): 1 | -1 => (x < 0 ? 1 : -1);

/** Lugar que um Red reserva só para si: a cama de baixo, a de cima, o armário, uma roda, o filtro ou o registro da água, um da cozinha ou uma cadeira da mesa. */
export type SpotKind = 'lower' | 'upper' | 'closet' | 'wheel' | 'filter' | 'valve' | 'fridge' | 'stove' | 'buffet' | 'stoolFront' | 'stoolBack';
export interface Spot { kind: SpotKind; /** Onde se para para usá-lo. */ x: number }

/** Lugares de um quarto, a partir do meio dele. */
export const spotsOf = (modules: Modules): Spot[] => [
  ...DORMITORY[modules].bunks.flatMap((x): Spot[] => [
    { kind: 'lower', x },
    { kind: 'upper', x: x + ladderSide(x) * BUNK.ladder },
  ]),
  { kind: 'closet', x: 0 },
];

/** Móvel que avança para a frente: até onde se caminha diante dele. */
export interface Obstacle { x: number; halfWidth: number; freeDepth: number }

const besideBunks = (modules: Modules): Obstacle[] =>
  DORMITORY[modules].bunks.map((x) => ({ x, halfWidth: BUNK.ladderReach, freeDepth: BUNK.standing }));

const OBSTACLES: Partial<Record<Activity, BySize<Obstacle[]>>> = {
  sleep: { 1: besideBunks(1), 2: besideBunks(2), 3: besideBunks(3) },
};

export const obstaclesOf = (activity: Activity, modules: Modules): Obstacle[] =>
  OBSTACLES[activity]?.[modules] ?? [];
