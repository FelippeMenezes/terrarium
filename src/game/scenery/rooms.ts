import {
  AISLE, BACK_WALL, BOARD_THICKNESS, DOOR_DEPTH, FLOORS, GLASS_THICKNESS, MODULE_WIDTH, SHAFT_WIDTH, WALL_WIDTH, WORLD_WIDTH,
} from '../../sim/aquarium/map.ts';
import { isAllGlass, type Modules } from '../../sim/furniture/index.ts';
import type { Activity } from '../../sim/types.ts';

// Medidas do cenário. O jogo e a ferramenta que fotografa as peças (tools/bake)
// leem este mesmo arquivo. Se mudar algo, rode "npm run bake:rooms".

export { AISLE, BACK_WALL, BOARD_THICKNESS, DOOR_DEPTH, GLASS_THICKNESS, SHAFT_WIDTH, WALL_WIDTH };
/** Altura livre da sala. */
const ROOM_HEIGHT = 190;
/** Quanto o vidro fica recuado entre as tábuas: é o que mostra a grossura delas. */
export const GLASS_RECESS = 4;
/** Entre dois andares: a tábua do piso, o vidro e a tábua do teto de baixo. */
export const SLAB_HEIGHT = GLASS_THICKNESS + BOARD_THICKNESS * 2;
/** De um andar ao outro: a sala e a laje de vidro e madeira. */
export const FLOOR_HEIGHT = ROOM_HEIGHT + SLAB_HEIGHT;
/** Largura do mapa. */
export const MAP_WIDTH = WORLD_WIDTH;
/** Nas pontas, metade do vidro da parede fica além da última casa, e a moldura começa depois dele. */
export const SIDE_MARGIN = GLASS_THICKNESS / 2;
/** Em cima do primeiro andar: a tábua do teto dele e o vidro, e só então a moldura. */
export const TOP_MARGIN = GLASS_THICKNESS + BOARD_THICKNESS;
/** Altura do mapa, sem o cascalho. */
export const MAP_HEIGHT = FLOORS * FLOOR_HEIGHT;
/** Altura do cascalho no fundo. */
export const GRAVEL_HEIGHT = 80;

/** Vão das portas nas paredes laterais: metade da largura e altura. */
export const DOOR_HALF = 34;
/** Altura da porta lateral das salas. */
export const DOOR_HEIGHT = 98;
/** Raio do cano do elevador. */
export const PIPE_RADIUS = 44;
/**
 * Do vidro até o meio do cano. Ele é mais largo que a porta: no mesmo centro dela, a luva da emenda passaria da frente do
 * aquário. Por isso fica um pouco mais para o fundo.
 */
export const PIPE_DEPTH = DOOR_DEPTH + 6;
/** Meia largura da faixa fechada do cano, entre as duas portas laterais. */
export const STRIP_HALF = 28;

/** Altura do chão de cada andar, aceitando andar fracionado (no elevador). */
export const floorY = (floor: number) => (floor + 1) * FLOOR_HEIGHT - SLAB_HEIGHT;

/** Do meio da sala até o lado de dentro da parede. */
export const innerHalf = (modules: Modules) => (modules * MODULE_WIDTH) / 2 - WALL_WIDTH;
/** Quanto a borda do piso avança à frente do corredor. */
export const FLOOR_LIP = 14;
/** Interior das salas. */
export const ROOM_INNER = { height: ROOM_HEIGHT, depth: BACK_WALL - FLOOR_LIP };
type Sizes = Record<Modules, readonly [width: number, height: number]>;
const FURNISHED: Sizes = { 1: [1024, 512], 2: [1024, 1024], 3: [2048, 1024] };
/** Sem móveis, metade da memória dá a mesma nitidez. */
const BARE: Sizes = { 1: [512, 512], 2: [1024, 512], 3: [1024, 1024] };
/** O laboratório, a sala de localização, a fábrica, o ateliê, a academia, o estande de tiro, a sala de cardio e a de circuito têm telas, teclas e letras miúdas: a mesma nitidez nas duas menores e, na grande, o que cabe sem passar da memória das outras. */
const DETAILED: Sizes = { 1: [1024, 1024], 2: [2048, 1024], 3: [2048, 1024] };
/** Tamanho da textura de uma sala. Potência de 2: placas antigas exigem. */
export const atlasSize = (activity: Activity, modules: Modules) =>
  (activity === 'idle' || isAllGlass(activity) ? BARE : activity === 'lab' || activity === 'radar' || activity === 'factory' || activity === 'atelier' || activity === 'gym' || activity === 'range' || activity === 'cardio' || activity === 'circuit' ? DETAILED : FURNISHED)[modules];
/** Lado máximo de uma textura, em pontos: placas antigas não aceitam mais. */
export const MAX_TEXTURE = 2048;
/** Triângulos por módulo, fora a casca da sala. Na vazia, são só os canudos, os fios, a LED, o encanamento e o exaustor. */
const TRIANGLES: Partial<Record<Activity, number>> = { bedroom: 7300, idle: 1250, generate: 3600, water: 5700, cook: 11400, storage: 8000, clinic: 16000, lab: 9500, radar: 11000, factory: 12000, atelier: 13000, gym: 9000, range: 9000, cardio: 11000, circuit: 10000 };
/** Quantos triângulos a malha desta sala pode ter. */
export const furnitureTriangles = (activity: Activity, modules: Modules) => (TRIANGLES[activity] ?? 3900) * modules;
/** Pixels por unidade nas imagens gravadas. */
export const VIEW_RESOLUTION = 1.5;
/** Altura da câmera na foto única de cada sala, usada sem placa de vídeo. */
export const FLAT_EYE_Y = 135;
/** Distância da câmera nessa foto. */
const FLAT_EYE_DISTANCE = 900;
/** Tamanho, nessa foto, do que está a uma profundidade: 1 = junto ao vidro. */
export const flatScale = (depth: number) => FLAT_EYE_DISTANCE / (FLAT_EYE_DISTANCE + depth);
