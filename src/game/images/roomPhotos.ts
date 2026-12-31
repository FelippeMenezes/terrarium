import type Phaser from 'phaser';
import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { hasCloset } from '../../sim/furniture/index.ts';
import { loadImage } from '../files.ts';
import type { ClosetDoors } from '../mechanisms/ClosetDoors.ts';
import { TOILET_DOOR } from '../mechanisms/toiletDoor.ts';
import { brandsOf, CLOSET_SHEET } from '../scenery/closetBrand.ts';
import { isUnlit } from '../scenery/roomLights.ts';
import { ROOM_INNER, VIEW_RESOLUTION, WALL_WIDTH } from '../scenery/rooms.ts';
import { ClosetDrawings } from './ClosetDrawings.ts';
import { addPhoto, canvasOf } from './photo.ts';

// As fotos das salas, tiradas por `npm run bake:rooms`. Há uma para cada ambiente e tamanho, e o que muda de uma sala para
// outra (marcas do armário, luz apagada) é pintado aqui, uma vez só, ao abrir o jogo.

/** A foto como veio da ferramenta. Nela, os armários estão abertos. */
const flatName = ({ activity, modules }: Pick<Room, 'activity' | 'modules'>) => `${activity}-${modules}-flat`;
/** A mesma foto, já com as portas do armário fechadas. */
export const closedName = (room: Room) =>
  hasCloset(room.activity) ? `${flatName(room)}-${brandsOf(room).flat().join('-')}` : flatName(room);
/** A foto que vai para a tela: apagada, se for o caso. */
export const photoName = (room: Room) => (isUnlit(room) ? `${closedName(room)}-unlit` : closedName(room));
/** Quanto da luz sobra em uma sala trancada. No 3D, varia com a profundidade (RoomMeshes). */
const UNLIT = '#3f4458';

/** Baixa e prepara todas as fotos do cenário. Devolve quem desenha as portas dos armários em movimento. */
export async function loadRoomPhotos(scene: Phaser.Scene, layout: Layout, doors: ClosetDoors): Promise<ClosetDrawings> {
  const names = new Set(['gravel', 'shaft-back', 'shaft-front', CLOSET_SHEET, TOILET_DOOR.name, ...layout.rooms.map(flatName)]);
  await Promise.all([...names].map((name) => loadPhoto(scene, name)));
  const drawings = closeClosets(scene, layout, doors);
  addUnlit(scene, layout);
  return drawings;
}

/** Baixa uma foto e a guarda no tamanho em que aparece com o zoom no máximo. */
async function loadPhoto(scene: Phaser.Scene, key: string): Promise<void> {
  const source = await loadImage(`rooms/${key}.webp`);
  // Guarda menor: reduzir a cada quadro custa caro.
  const { canvas, context } = addPhoto(
    scene, key, Math.round(source.width / VIEW_RESOLUTION), Math.round(source.height / VIEW_RESOLUTION),
  );
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
}

/**
 * Faz uma foto da sala com os armários fechados, por tamanho e marcas. Assim só as portas que estão se mexendo custam
 * algo por quadro.
 */
function closeClosets(scene: Phaser.Scene, { rooms }: Layout, doors: ClosetDoors): ClosetDrawings {
  const drawings = new ClosetDrawings(scene, doors, canvasOf(scene, CLOSET_SHEET), (room) => canvasOf(scene, flatName(room)));
  const bedrooms = rooms.filter(({ activity }) => hasCloset(activity));
  for (const room of bedrooms) {
    if (scene.textures.exists(closedName(room))) continue;
    const photo = canvasOf(scene, flatName(room));
    const { context } = addPhoto(scene, closedName(room), photo.width, photo.height);
    context.drawImage(photo, 0, 0);
    context.translate(photo.width / 2, ROOM_INNER.height);
    for (const closet of doors.closets) if (closet.room === room) drawings.paintDoors(context, closet, 0);
  }
  // A foto de portas abertas já foi recortada, e a folha com todas as caixas, copiada.
  scene.textures.remove(CLOSET_SHEET);
  for (const name of new Set(bedrooms.map(flatName))) scene.textures.remove(name);
  return drawings;
}

/**
 * Uma foto escurecida para cada tipo de sala trancada. Pronta ao carregar: escurecer a cada quadro custaria caro no
 * processador.
 */
function addUnlit(scene: Phaser.Scene, { rooms }: Layout): void {
  for (const room of rooms) {
    if (!isUnlit(room) || scene.textures.exists(photoName(room))) continue;
    const photo = canvasOf(scene, closedName(room));
    const { context } = addPhoto(scene, photoName(room), photo.width, photo.height);
    context.drawImage(photo, 0, 0);
    context.globalCompositeOperation = 'multiply';
    context.fillStyle = UNLIT;
    // Só o interior: a frente das paredes e o vidro entre os andares continuam na luz da casa.
    context.fillRect(WALL_WIDTH, 0, photo.width - WALL_WIDTH * 2, ROOM_INNER.height);
  }
}
