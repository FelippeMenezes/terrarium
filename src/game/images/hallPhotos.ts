import type Phaser from 'phaser';
import type { Room } from '../../sim/aquarium/layout.ts';
import { CELL_WIDTH } from '../../sim/aquarium/map.ts';
import { type HallFace, hallFaces, type HallPoint, hallShade } from '../scenery/glassHall.ts';
import { BOARD_THICKNESS, FLAT_EYE_Y, FLOOR_HEIGHT, flatScale, floorY, innerHalf, ROOM_INNER, WALL_WIDTH } from '../scenery/rooms.ts';
import { GAP } from './flatView.ts';
import { addPhoto, canvasOf } from './photo.ts';

// A foto de cada vão de vidro, pintada uma vez, ao abrir o jogo: uma por largura. As faces são as do 3D (glassHall.ts). A porta e o vidro de
// baixo são copiados da foto da entrada, que é da mesma família.

/** A foto de onde saem a porta e o vidro. */
export const HALL_SOURCE = 'entrance-3-flat';

export const hallName = ({ width }: Pick<Room, 'width'>) => `glass-hall-${Math.round(width / CELL_WIDTH)}`;

/** Pinta a foto do vão desta largura, se ainda não houver. */
export function addHallPhoto(scene: Phaser.Scene, room: Room): void {
  if (scene.textures.exists(hallName(room))) return;
  const source = canvasOf(scene, HALL_SOURCE);
  const scale = source.height / FLOOR_HEIGHT;
  const { width } = room;
  const { context } = addPhoto(scene, hallName(room), Math.round(width * scale), source.height);
  context.scale(scale, scale);
  const bottom = ROOM_INNER.height;

  // Em um vão muito largo, as paredes laterais e as portas sairiam esticadas: ali elas ficam como na maior sala. Só pode ser assim porque
  // ninguém entra nele; um Red segue a perspectiva de verdade (projectFlat).
  const [half, full] = [width / 2 - WALL_WIDTH, innerHalf(3)];
  const ratio = Math.min(1, half / full);
  const narrowing = Math.min(1, full / half);
  const eyeY = floorY(0) - FLAT_EYE_Y;
  const project = ([x, y, depth]: HallPoint): [number, number] => {
    const size = flatScale(depth);
    return [width / 2 + (x - width / 2) * (1 - (1 - size) * narrowing), eyeY + (y - eyeY) * size];
  };
  for (const face of hallFaces({ left: 0, width, floor: 0 })) fillFace(context, face, project);

  // A grossura das paredes, que a beirada e o vidro em pé cobrem (glassPhotos.ts)
  context.fillStyle = '#729c9a';
  for (const left of [0, width - WALL_WIDTH]) context.fillRect(left, 0, WALL_WIDTH, bottom);

  // Em um vão menor que a entrada, a parede lateral encolhe, e só para os lados: a porta também
  const [from, to] = [full * GAP.far - 7, full * GAP.near + 2];
  const [cut, tall] = [bottom - DOOR_TOP, DOOR_TOP];
  for (const side of [1, -1]) {
    context.save();
    context.translate(width / 2 + side * (half - full * ratio), 0);
    context.scale(side * ratio, 1);
    context.drawImage(source, source.width / 2 + from * scale, cut * scale, (to - from) * scale, tall * scale, from, cut, to - from, tall);
    context.restore();
  }

  for (const face of hallShade({ left: 0, width, floor: 0 }, true)) fillFace(context, face, project);

  // O vidro e a tábua de baixo, repetidos até cobrir a largura toda
  const under = bottom;
  const wide = source.width / scale;
  for (let left = 0; left < width; left += wide)
    context.drawImage(source, 0, under * scale, source.width, source.height - under * scale, left, under, wide, FLOOR_HEIGHT - under);
  context.fillStyle = '#8fb6b3';
  context.fillRect(0, under, width, BOARD_THICKNESS);
}

/** Até que altura se copia a porta, com o batente. */
const DOOR_TOP = 104;

/** Pinta uma face com o degradê dela. */
function fillFace(context: CanvasRenderingContext2D, { corners, from, to }: HallFace, project: (point: HallPoint) => [number, number]): void {
  const [a, b, c, d] = corners.map(project) as [[number, number], [number, number], [number, number], [number, number]];
  // O degradê é perpendicular à primeira beirada, também quando ela é inclinada
  const [alongX, alongY] = [b[0] - a[0], b[1] - a[1]];
  const size = Math.hypot(alongX, alongY) || 1;
  const [normalX, normalY] = [-alongY / size, alongX / size];
  const [nearX, nearY] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const far = ((c[0] + d[0]) / 2 - nearX) * normalX + ((c[1] + d[1]) / 2 - nearY) * normalY;
  const gradient = context.createLinearGradient(nearX, nearY, nearX + normalX * far, nearY + normalY * far);
  for (const [at, [color, alpha]] of [[0, from], [1, to]] as const)
    gradient.addColorStop(at, `${color}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`);
  context.fillStyle = gradient;
  context.beginPath();
  for (const point of [a, b, c, d]) context.lineTo(...point);
  context.closePath();
  context.fill();
  // Faces opacas vizinhas se sobrepõem um pouco: sem isso, sai um risco claro na emenda
  if (from[1] < 1 || to[1] < 1) return;
  context.strokeStyle = gradient;
  context.lineWidth = 0.6;
  context.stroke();
}
