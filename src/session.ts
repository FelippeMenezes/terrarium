// Ponto de encontro das três partes do jogo: a simulação (src/sim), o desenho (src/game) e o painel (src/ui).
// O desenho e o painel não se conhecem. Os dois leem o `world` e trocam recados pela `session`.

import { startingRed } from './setup/aninha.ts';
import { createDemoAquarium } from './setup/demoAquarium.ts';
import { sampleEnergies, sampleRed } from './setup/sampleReds.ts';
import { readUrlOptions } from './setup/urlOptions.ts';
import { createRandom } from './sim/random.ts';
import { World } from './sim/world/World.ts';

const options = readUrlOptions(window.location.search);

/** O jogador pediu, pela URL, o modo sem placa de vídeo. */
export const { forceCanvas } = options;

/** O mundo do jogo. A semente é a hora em que ele abre: a vida dos Reds é diferente a cada vez. */
export const world = new World(Date.now(), createDemoAquarium(), sampleRed);
sampleEnergies(options.population, createRandom(Date.now())).forEach((energy, i) => world.add(startingRed(i), energy));

/** Aproximar, afastar, enquadrar o mapa inteiro ou seguir um Red. */
type CameraRequest = 'in' | 'out' | 'all' | { follow: number };

export const session = {
  /** O Red em que o jogador clicou. */
  selectedId: null as number | null,
  /** Tempo médio de CPU por quadro, em ms. Não inclui o trabalho da placa de vídeo. */
  frameCost: 0,
  /** Quantas vezes por segundo a tela é redesenhada. */
  fps: 0,
  /** Nome do modo de desenho em uso, para o painel. */
  renderer: '',
  /** Pedido do painel para a câmera; ela atende no próximo quadro e limpa. */
  cameraRequest: null as CameraRequest | null,
  /** Volume do som, de 0 (mudo) a 1. */
  volume: 0.8,
};
