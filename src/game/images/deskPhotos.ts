import type Phaser from 'phaser';
import type { Room } from '../../sim/aquarium/layout.ts';
import { CM } from '../../sim/aquarium/map.ts';
import { STORAGE } from '../../sim/furniture/index.ts';
import { middlesOf } from '../../sim/furniture/modules.ts';
import type { Project } from '../residents/ResidentMotion.ts';
import { FLOOR_HEIGHT } from '../scenery/rooms.ts';
import { addPhoto, canvasOf } from './photo.ts';
import { photoName } from './roomPhotos.ts';

const { desk, paper } = STORAGE;
/** Do meio de um pino ao outro e a altura de um bloco: ver desk, em rooms.glsl. */
const [STUD, BLOCK] = [0.8 * CM, 0.96 * CM];
/** Até onde o tampo cobre quem está atrás dele: daqui para o fundo ficam o papel e as mãos de quem escreve. */
const HANDS = paper.depth - paper.half[1]!;

/** As partes da mesa que se veem de frente: os dois pés, o painel e o tampo. x a partir do meio dela, altura e profundidade. */
const BOXES = [
  { x: [-desk.halfWidth, 2 * STUD - desk.halfWidth], y: [0, desk.height], depth: [desk.depth - desk.halfDepth, desk.depth + desk.halfDepth] },
  { x: [desk.halfWidth - 4 * STUD, desk.halfWidth], y: [0, desk.height], depth: [desk.depth - desk.halfDepth, desk.depth + desk.halfDepth] },
  { x: [-desk.halfWidth, desk.halfWidth], y: [2 * BLOCK, desk.height], depth: [desk.depth - desk.halfDepth, desk.depth - desk.halfDepth + 2 * STUD] },
  { x: [-desk.halfWidth, desk.halfWidth], y: [4 * BLOCK, desk.height + 1.6], depth: [desk.depth - desk.halfDepth, HANDS] },
] as const;

type Point = [x: number, y: number];
/** O menor contorno em volta destes pontos, sem reentrâncias: como um elástico esticado em volta deles. */
export function hullOf(points: readonly Point[]): Point[] {
  const sorted = [...points].sort(([a, b], [c, d]) => a - c || b - d);
  const half = (list: Point[]) => {
    const line: Point[] = [];
    for (const point of list) {
      for (;;) {
        const [a, b] = [line.at(-2), line.at(-1)];
        if (!a || !b || (b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]) > 0) break;
        line.pop();
      }
      line.push(point);
    }
    return line.slice(0, -1);
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** Um ponto da sala: x a partir do meio do módulo, altura e profundidade. */
export type Corner = readonly [x: number, y: number, depth: number];

/**
 * Recorta da foto da sala o que há dentro destas formas, para ir na frente de quem passa atrás delas. Cada forma é o contorno em
 * volta dos seus pontos. As fotos não têm profundidade: sem isto, o Red apareceria por cima do móvel. Devolve o nome da foto
 * recortada, uma só por tipo e tamanho de sala.
 */
export function cutShapes(scene: Phaser.Scene, room: Room, project: Project, name: string, shapes: readonly (readonly Corner[])[]): string {
  const key = `${room.activity}-${name}-${room.modules}`;
  if (scene.textures.exists(key)) return key;
  const photo = canvasOf(scene, photoName(room));
  const { context } = addPhoto(scene, key, photo.width, photo.height);
  context.save();
  context.scale(photo.width / room.width, photo.height / FLOOR_HEIGHT);
  for (const middle of middlesOf(room.modules)) for (const shape of shapes) {
    const corners = shape.map(([x, y, depth]): Point => {
      const at = project(room.left + room.width / 2 + middle + x, room.floor, depth, y);
      return [at.x - room.left, at.y - room.floor * FLOOR_HEIGHT];
    });
    context.beginPath();
    for (const corner of hullOf(corners)) context.lineTo(...corner);
    context.fill();
  }
  context.restore();
  context.globalCompositeOperation = 'source-in';
  context.drawImage(photo, 0, 0);
  return key;
}

/** As mesas do depósito e do ambiente clínico, na frente de quem se senta atrás delas, como as da cozinha (dinerTables.ts). */
export const cutDesks = (scene: Phaser.Scene, room: Room, project: Project): string => cutShapes(scene, room, project, 'desks',
  BOXES.map((box) => box.x.flatMap((x) => box.y.flatMap((y) => box.depth.map((depth): Corner => [desk.x + x, y, depth])))));
