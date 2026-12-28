import { AISLE, FLOORS, ROOM_WIDTH, SHAFT_WIDTH, WORLD_WIDTH } from '../sim/map.ts';

// Medidas do cenário. O jogo e a ferramenta que fotografa as peças (tools/bake)
// leem este mesmo arquivo. Se mudar algo, rode "npm run bake:rooms".

export { AISLE, ROOM_WIDTH, SHAFT_WIDTH };
export const FLOOR_HEIGHT = 180;
export const MAP_WIDTH = WORLD_WIDTH;
export const MAP_HEIGHT = FLOORS * FLOOR_HEIGHT;
export const GRAVEL_HEIGHT = 80;
export const CAP_SIZE = [80, 40] as const;
/** Altura da superfície da tampinha dentro da imagem dela. */
export const CAP_SURFACE = 9;

/** Meia largura da faixa fechada do cano, entre as duas portas laterais. */
export const STRIP_HALF = 28;

/** Altura do chão de cada andar, aceitando andar fracionado (no elevador). */
export const floorY = (floor: number) => (floor + 1) * FLOOR_HEIGHT - 14;

/** Interior da sala: meia largura, altura e profundidade. */
export const ROOM_INNER = { halfWidth: 440, height: 166, depth: 150 + AISLE };
/** Quanto a borda do piso avança à frente do corredor. */
export const FLOOR_LIP = 14;
/** Tamanho da textura de cada sala. Potência de 2: placas antigas exigem. */
export const ATLAS_SIZE = [2048, 1024] as const;
export const FURNITURE_TRIANGLES = 6000;
/** Pixels por unidade nas imagens gravadas. */
export const VIEW_RESOLUTION = 1.5;
/** Altura da câmera na foto única de cada sala, usada sem placa de vídeo. */
export const FLAT_EYE_Y = 135;
/** Distância da câmera nessa foto. */
export const FLAT_EYE_DISTANCE = 900;
