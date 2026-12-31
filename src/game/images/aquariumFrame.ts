import type Phaser from 'phaser';
import { GRAVEL_HEIGHT, MAP_HEIGHT, MAP_WIDTH, SIDE_MARGIN, TOP_MARGIN } from '../scenery/rooms.ts';
import { addGradient, type Stop } from './photo.ts';

/** Moldura de metal que prende o aquário na parede: quatro faixas em degradê, em volta do mapa. */
export function addFrame(scene: Phaser.Scene): void {
  const bottom = MAP_HEIGHT + GRAVEL_HEIGHT;
  const top = -TOP_MARGIN;
  const strip = (key: string, x: number, y: number, width: number, height: number, depth = 30) =>
    scene.add.image(x, y, key).setOrigin(0).setDepth(depth).setDisplaySize(width, height);
  const metal: Stop[] = [
    [0, '#20272c'], [0.08, '#8d9aa0'], [0.2, '#59656b'], [0.6, '#38424a'], [0.85, '#6f7c82'],
    [0.93, '#c9e6ea'], [1, '#1a2226'],
  ];
  const flipped = metal.map(([at, color]): Stop => [1 - at, color]).reverse();
  addGradient(scene, 'frame-left', false, metal);
  addGradient(scene, 'frame-right', false, flipped);
  addGradient(scene, 'frame-top', true, metal);
  addGradient(scene, 'frame-bottom', true, flipped);
  const SIZE = 58;
  strip('frame-left', -SIDE_MARGIN - SIZE, top - SIZE, SIZE, bottom - top + SIZE * 2);
  strip('frame-right', MAP_WIDTH + SIDE_MARGIN, top - SIZE, SIZE, bottom - top + SIZE * 2);
  strip('frame-top', -SIDE_MARGIN - SIZE, top - SIZE, MAP_WIDTH + (SIDE_MARGIN + SIZE) * 2, SIZE, 31);
  strip('frame-bottom', -SIDE_MARGIN - SIZE, bottom, MAP_WIDTH + (SIDE_MARGIN + SIZE) * 2, SIZE, 31);
}
