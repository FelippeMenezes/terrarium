import type Phaser from 'phaser';
import type { Room } from '../../sim/aquarium/layout.ts';
import { DINER, ledsOf } from '../../sim/furniture/index.ts';
import type { Project } from '../residents/ResidentMotion.ts';
import { FLOOR_HEIGHT } from '../scenery/rooms.ts';
import { addPhoto, canvasOf } from './photo.ts';
import { photoName } from './roomPhotos.ts';

/**
 * As mesas da cozinha, recortadas da foto da sala para serem postas de novo na frente de quem se senta atrás delas. As
 * fotos não têm profundidade: sem isto, as pernas dele apareceriam por cima da mesa. Devolve o nome da foto recortada, uma
 * só por tamanho de sala.
 */
export function cutTables(scene: Phaser.Scene, room: Room, project: Project): string {
  const key = `diner-tables-${room.modules}`;
  const { x, depth, radius, height } = DINER.table;
  if (scene.textures.exists(key)) return key;
  const photo = canvasOf(scene, photoName(room));
  const { context } = addPhoto(scene, key, photo.width, photo.height);
  context.save();
  context.scale(photo.width / room.width, photo.height / FLOOR_HEIGHT);
  /** Um disco deitado, do raio `wide`, a esta altura do piso. */
  const ring = (middle: number, wide: number, up: number) => Array.from({ length: 32 }, (_, i) => {
    const angle = (i / 32) * Math.PI * 2;
    const at = project(
      room.left + room.width / 2 + middle + x + Math.cos(angle) * wide,
      room.floor,
      depth + Math.sin(angle) * wide,
      up,
    );
    return [at.x - room.left, at.y - room.floor * FLOOR_HEIGHT] as const;
  });
  const fill = (points: (readonly [number, number])[]) => {
    context.beginPath();
    for (const point of points) context.lineTo(...point);
    context.fill();
  };
  // Tampo, miolo e pé: em cada um, o disco de cima, o de baixo e o que há entre eles
  for (const middle of ledsOf(room.modules))
    for (const [wide, low, high] of [
      [radius, height - 5.2, height],
      [15.5, 4, height - 4],
      [radius, 0, 5.2],
    ] as const) {
      const [bottom, top] = [ring(middle, wide, low), ring(middle, wide, high)];
      fill(bottom);
      fill(top);
      fill([bottom[0]!, bottom[16]!, top[16]!, top[0]!]);
    }
  context.restore();
  context.globalCompositeOperation = 'source-in';
  context.drawImage(photo, 0, 0);
  return key;
}
