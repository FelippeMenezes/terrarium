import type Phaser from 'phaser';
import type { Layout } from '../../sim/aquarium/layout.ts';
import { drawPrints, PIPE_SIDES, printOnPhoto } from '../scenery/pipeBrand.ts';
import { BOARD_THICKNESS, FLOOR_HEIGHT, ROOM_INNER, SHAFT_WIDTH } from '../scenery/rooms.ts';
import { addGradient, addPhoto, canvasOf } from './photo.ts';
import { finishedName } from './roomPhotos.ts';

// As fotos dos elevadores: o cano com cada marca impressa, a porta dele e as pontas de cima e de baixo do vão.

/** Nome da foto do cano com este desenho impresso. */
export const pipeName = (side: number) => `shaft-front-${side}`;

/** Pinta tudo, uma vez, ao abrir o jogo. */
export function addShaftPhotos(scene: Phaser.Scene, layout: Layout): void {
  // Da cor do cano, com a borracha na beirada
  addGradient(scene, 'door', false, [[0, '#aaa79d'], [0.7, '#d8d5ca'], [0.85, '#b7b4aa'], [0.86, '#33383b'], [1, '#33383b']]);
  printPipes(scene);
  // Em cima, a foto da sala ou do vidro do alto traz uma tábua, e um pedaço de cano a cobre. Embaixo, a tábua do teto da
  // sala continua.
  addStrip(scene, 'shaft-cap', ['shaft-back', 'shaft-front'], () => 0);
  addStrip(scene, 'shaft-board', [finishedName(layout.rooms[0]!)], (photo) => (photo.width - SHAFT_WIDTH) / 2);
}

/** Uma cópia da foto do cano para cada lado impresso. */
function printPipes(scene: Phaser.Scene): void {
  const pipe = canvasOf(scene, 'shaft-front');
  const prints = drawPrints(256 * PIPE_SIDES, 384);
  for (let side = 0; side < PIPE_SIDES; side++) {
    const { context } = addPhoto(scene, pipeName(side), pipe.width, pipe.height);
    context.drawImage(pipe, 0, 0);
    printOnPhoto(context, prints, side, ROOM_INNER.height);
  }
}

/** A faixa de baixo de algumas fotos, uma por cima da outra, da altura de uma tábua. `left`: de que ponto delas começa. */
function addStrip(scene: Phaser.Scene, key: string, from: string[], left: (photo: HTMLCanvasElement) => number): void {
  const { canvas, context } = addPhoto(scene, key, SHAFT_WIDTH, Math.ceil(BOARD_THICKNESS));
  for (const name of from) {
    const photo = canvasOf(scene, name);
    const tall = (photo.height * BOARD_THICKNESS) / FLOOR_HEIGHT;
    context.drawImage(photo, left(photo), photo.height - tall, SHAFT_WIDTH, tall, 0, 0, canvas.width, canvas.height);
  }
}
