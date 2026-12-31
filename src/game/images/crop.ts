import type Phaser from 'phaser';
import type { Elevator } from '../../sim/aquarium/layout.ts';
import type { Doors } from '../mechanisms/Doors.ts';
import type { Place } from '../residents/ResidentMotion.ts';
import { PIPE_RADIUS, STRIP_HALF } from '../scenery/rooms.ts';

// As fotos não têm profundidade: nada nelas se esconde sozinho atrás de uma parede. O que no 3D a placa de vídeo resolve,
// aqui é um recorte na imagem do Red.

/**
 * Visto de baixo, quem está no fundo da sala fica em parte escondido pela borda do piso; e
 * quem passa por uma porta, pela parede. As fotos não têm profundidade, então o corte é aqui.
 */
export function cropToPlace(
  image: Phaser.GameObjects.Image, { from = -Infinity, to = Infinity }: Place, edge: number | null,
): void {
  const start = image.x - image.displayWidth * image.originX;
  const left = Math.max(0, (from - start) / image.scaleX);
  const right = Math.min(image.width, (to - start) / image.scaleX);
  // Folga para a sombra dos pés, que passa um pouco do chão.
  const visible = edge === null ? Infinity
    : (edge + 4 - (image.y - image.displayHeight * image.originY)) / image.scaleY;
  if (left === 0 && right === image.width && visible >= image.height) image.setCrop();
  else image.setCrop(left, 0, Math.max(0, right - left), Math.max(0, Math.min(image.height, visible)));
}

/** Mostra só a parte da imagem que está sobre a faixa fechada do cano ou sobre porta fechada. */
export function cropToPipe(image: Phaser.GameObjects.Image, shaft: Elevator, doors: Doors): void {
  const left = image.x - image.displayWidth / 2;
  // As portas do andar dizem que parte do cano esconde a silhueta.
  const reach = (side: 0 | 1) => (doors.openness(shaft.doors[side]) > 0 ? STRIP_HALF : PIPE_RADIUS);
  const from = Math.max(left, shaft.x - reach(0));
  const to = Math.min(left + image.displayWidth, shaft.x + reach(1));
  if (to <= from) {
    image.setVisible(false);
    return;
  }
  image.setCrop((from - left) / image.scaleX, 0, (to - from) / image.scaleX, image.height);
}
