import { Layout } from './sim/layout';
import { createRandom } from './sim/random';
import { randomPlan } from './sim/randomPlan';
import type { HairStyle, NewResident, Personality } from './sim/types';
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
const layout = new Layout(randomPlan(createRandom(DEMO_AQUARIUM)));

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
export const SHIRTS = ['#d94f45', '#3f7fd1', '#4fa65a', '#e39a2d', '#8a5cc2'];

const NAMES = [
  'Ana', 'Beto', 'Cida', 'Davi', 'Elza', 'Fábio', 'Gina', 'Hugo', 'Iara', 'Joca',
  'Kátia', 'Léo', 'Mara', 'Nilo', 'Olga', 'Pepe', 'Rita', 'Saulo', 'Tina', 'Vera',
];
const HAIR_STYLES: HairStyle[] = ['long', 'short', 'bun', 'curly'];
const PERSONALITIES: Personality[] = ['glutton', 'lazy', 'social', 'grumpy'];

const pick = <T>(list: T[], index: number): T => list[index % list.length]!;

/** Visuais iniciais diferentes. Cada um ocupa memória de imagem, por isso se repetem. */
const SAMPLE_LOOKS = 24;

function sample(position: number): NewResident {
  const index = position % SAMPLE_LOOKS;
  return {
    name: pick(NAMES, position),
    personality: pick(PERSONALITIES, index),
    look: {
      skin: pick(SKINS, index * 3 + 1),
      hair: pick(HAIRS, index + (index >> 2)),
      hairStyle: pick(HAIR_STYLES, index + (index >> 2)),
      shirt: pick(SHIRTS, index),
    },
  };
}

/** ?reds=100 muda a população inicial, para teste de carga. */
const requested = Number(params.get('reds') ?? 100);
const population = Number.isInteger(requested) && requested >= 0 ? requested : 100;
for (let i = 0; i < population; i++) {
  if (!world.add(sample(i))) break;
}
