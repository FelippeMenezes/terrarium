import type Phaser from 'phaser';
import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { hasCloset } from '../../sim/furniture/index.ts';
import { loadImage } from '../files.ts';
import { STORAGE_PRINTS } from '../mechanisms/storageDoors.ts';
import { TOILET_DOOR } from '../mechanisms/toiletDoor.ts';
import { brandsOf, CLOSET_SHEET } from '../scenery/closetBrand.ts';
import { closetsIn } from '../scenery/closets.ts';
import { isUnlit } from '../scenery/roomLights.ts';
import { isHall } from '../scenery/glassHall.ts';
import { ROOM_INNER, VIEW_RESOLUTION, WALL_WIDTH } from '../scenery/rooms.ts';
import { paintCloset } from './closetPhotos.ts';
import { addHallPhoto, HALL_SOURCE, hallName } from './hallPhotos.ts';
import { addPhoto, canvasOf } from './photo.ts';

// As fotos das salas, tiradas por `npm run bake:rooms`. Há uma para cada ambiente e tamanho, e o que muda de uma sala para
// outra (marcas do armário, luz apagada) é pintado aqui, uma vez só, ao abrir o jogo.

/** A foto como veio da ferramenta. Nela, os armários não têm portas. */
const flatName = ({ activity, modules }: Pick<Room, 'activity' | 'modules'>) => `${activity}-${modules}-flat`;
/** A mesma foto, já com as portas dos armários. A de um vão de vidro é pintada ao abrir o jogo. */
export const finishedName = (room: Room) =>
  isHall(room) ? hallName(room) : hasCloset(room.activity) ? `${flatName(room)}-${brandsOf(room).flat().join('-')}` : flatName(room);
/** A foto que vai para a tela: apagada, se for o caso. */
export const photoName = (room: Room) => (isUnlit(room) ? `${finishedName(room)}-unlit` : finishedName(room));
/** Quanto da luz sobra em uma sala trancada. No 3D, varia com a profundidade (RoomMeshes). */
const UNLIT = '#3f4458';

/** Baixa e prepara todas as fotos do cenário. */
export async function loadRoomPhotos(scene: Phaser.Scene, layout: Layout): Promise<void> {
  const names = new Set(['gravel', 'shaft-back', 'shaft-front', CLOSET_SHEET, TOILET_DOOR.name, STORAGE_PRINTS.name, HALL_SOURCE, ...layout.rooms.filter((room) => !isHall(room)).map(flatName)]);
  await Promise.all([...names].map((name) => loadPhoto(scene, name)));
  for (const room of layout.rooms) if (isHall(room)) addHallPhoto(scene, room);
  addClosets(scene, layout);
  addUnlit(scene, layout);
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

/** Faz uma foto do quarto com as portas dos armários, por tamanho e marcas. Prontas ao carregar, não custam nada por quadro. */
function addClosets(scene: Phaser.Scene, layout: Layout): void {
  const sheet = canvasOf(scene, CLOSET_SHEET);
  const closets = closetsIn(layout);
  const bedrooms = new Set(closets.map(({ room }) => room));
  for (const room of bedrooms) {
    if (scene.textures.exists(finishedName(room))) continue;
    const photo = canvasOf(scene, flatName(room));
    const { context } = addPhoto(scene, finishedName(room), photo.width, photo.height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(photo, 0, 0);
    context.translate(photo.width / 2, ROOM_INNER.height);
    for (const closet of closets) if (closet.room === room) paintCloset(context, sheet, closet);
  }
  // Já copiadas para as fotos prontas.
  scene.textures.remove(CLOSET_SHEET);
  for (const name of new Set([...bedrooms].map(flatName))) scene.textures.remove(name);
}

/**
 * Uma foto escurecida para cada tipo de sala trancada. Pronta ao carregar: escurecer a cada quadro custaria caro no
 * processador.
 */
function addUnlit(scene: Phaser.Scene, { rooms }: Layout): void {
  for (const room of rooms) {
    if (!isUnlit(room) || scene.textures.exists(photoName(room))) continue;
    const photo = canvasOf(scene, finishedName(room));
    const { context } = addPhoto(scene, photoName(room), photo.width, photo.height);
    context.drawImage(photo, 0, 0);
    context.globalCompositeOperation = 'multiply';
    context.fillStyle = UNLIT;
    // Só o interior: a frente das paredes e o vidro entre os andares continuam na luz da casa.
    context.fillRect(WALL_WIDTH, 0, photo.width - WALL_WIDTH * 2, ROOM_INNER.height);
  }
}
