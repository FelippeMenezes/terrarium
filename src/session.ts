import { addGlassFloor } from './sim/glassFloor';
import { Layout } from './sim/layout';
import { createRandom } from './sim/random';
import { addWorkRooms, randomPlan } from './sim/randomPlan';
import type { HairStyle, NewResident, Personality } from './sim/types';
import { BUILDS, clothesFor, type Gender, type Slot, WARDROBE, type Worn } from './sim/wardrobe';
import { World } from './sim/World';

// Ponto de encontro entre a simulação, o Phaser (desenho) e o React (painel).

const params = new URLSearchParams(window.location.search);

/** ?renderer=canvas força o modo sem placa de vídeo. */
export const forceCanvas = params.get('renderer') === 'canvas';

/**
 * Aquário de demonstração, até o jogador poder construir. O número é a semente do sorteio:
 * enquanto não mudar, as salas e os elevadores são sempre os mesmos.
 */
const DEMO_AQUARIUM = 2;
const random = createRandom(DEMO_AQUARIUM);
// As salas de água e as cozinhas entram no fim, no lugar de salas vazias: assim o resto do sorteio continua igual.
const watered = addWorkRooms(addGlassFloor(randomPlan(random)), random, 'water');
const layout = new Layout(addWorkRooms(watered, random, 'cook'));

export const world = new World(Date.now(), layout);

export type CameraRequest = 'in' | 'out' | 'all' | { follow: number };

export const session = {
  selectedId: null as number | null,
  /** Tempo médio de CPU por quadro, em ms. Não inclui o trabalho da placa de vídeo. */
  frameCost: 0,
  fps: 0,
  renderer: '',
  /** Pedido do painel para a câmera; ela atende no próximo quadro e limpa. */
  cameraRequest: null as CameraRequest | null,
};

export const SKINS = ['#f6cfae', '#d9a074', '#9c6440', '#5f3b26'];
export const HAIRS = ['#2b1d18', '#8a4b22', '#e0b04a', '#c9c9d1'];

/** Alternam entre nomes de mulher e de homem: ver `sample`. */
const NAMES = [
  'Ana', 'Beto', 'Cida', 'Davi', 'Elza', 'Fábio', 'Gina', 'Hugo', 'Iara', 'Joca',
  'Kátia', 'Léo', 'Mara', 'Nilo', 'Olga', 'Pepe', 'Rita', 'Saulo', 'Tina', 'Vito',
];
const HAIR_STYLES: HairStyle[] = ['long', 'short', 'bun', 'curly'];
const PERSONALITIES: Personality[] = ['glutton', 'lazy', 'social', 'grumpy'];

const pick = <T>(list: T[], index: number): T => list[index % list.length]!;

/** Uma peça que serve, variando o modelo e a cor. */
function wear(slot: Slot, gender: Gender, index: number): Worn {
  const options = clothesFor(slot, gender);
  const item = pick(options, index);
  // A cada volta na lista, muda a cor: senão cada modelo sairia sempre na mesma.
  return { item, color: pick(WARDROBE[item].colors, index + Math.floor(index / options.length)) };
}

/** Visuais iniciais diferentes. Cada um ocupa memória de imagem, por isso se repetem. */
const SAMPLE_LOOKS = 24;

function sample(position: number): NewResident {
  const index = position % SAMPLE_LOOKS;
  const gender: Gender = index % 2 ? 'male' : 'female';
  return {
    name: pick(NAMES, position),
    personality: pick(PERSONALITIES, index),
    look: {
      gender,
      build: pick(BUILDS, (index >> 1) + Math.floor(index / 6)),
      skin: pick(SKINS, index * 3 + 1),
      hair: pick(HAIRS, index + (index >> 2)),
      hairStyle: pick(HAIR_STYLES, index + (index >> 2)),
      outfit: {
        top: wear('top', gender, index), bottom: wear('bottom', gender, index >> 1),
        shoes: wear('shoes', gender, index >> 2),
      },
    },
  };
}

/** ?reds=200 muda a população inicial, para teste de carga. */
const requested = Number(params.get('reds') ?? 200);
const population = Number.isInteger(requested) && requested >= 0 ? requested : 200;
for (let i = 0; i < population; i++) {
  if (!world.add(sample(i))) break;
}
