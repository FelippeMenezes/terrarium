import type Phaser from 'phaser';
import { FOOD_IDS, type Food } from '../../sim/residents/food.ts';
import { type Outfit, SLOTS } from '../../sim/residents/wardrobe.ts';
import type { Look, Personality } from '../../sim/types.ts';
import { loadImage } from '../files.ts';
import {
  CHARACTER_SCALE, CLIPS, FRAME_COUNT, FRAME_HEIGHT, FRAME_WIDTH, GROUND, isShadowOnly,
  SELECTION_COLOR, SHEET_COLUMNS,
} from '../residents/characters.ts';
import { figureOf } from '../residents/poses/index.ts';
import { addPhoto, addPhotoFrom } from './photo.ts';
import { PhotoStudio, type Shot } from './photoStudio.ts';

// Só para PCs sem placa de vídeo. O estúdio (photoStudio.ts) fotografa cada Red já vestido, em
// todas as poses, e aqui as fotos viram a folha de imagens que o Phaser desenha.

/** Pixels por unidade. A foto já sai no tamanho exato: ampliar a cada quadro custa caro. */
const SHEET_SCALE = CHARACTER_SCALE;

const pixels = (scale: number) => ({
  width: Math.round(FRAME_WIDTH * scale),
  height: Math.round(FRAME_HEIGHT * scale),
});

let studio: PhotoStudio | null | undefined;

/** Todas as fotos de um Red, em uma folha. */
async function photograph(look: Look, personality: Personality, shot: Shot): Promise<HTMLCanvasElement> {
  studio ??= PhotoStudio.open();
  if (studio) return studio.photograph(look, personality, shot);
  // Sem WebGL nenhum, nem o imitado: fotos prontas de cada corpo, com uma roupa só.
  const image = await loadImage(`characters/${figureOf(look)}.webp`);
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d', { willReadFrequently: true })!.drawImage(image, 0, 0);
  return canvas;
}

/** As fotos das comidas e da frigideira. Sem WebGL nenhum não há como tirá-las, e as mãos aparecem vazias. */
export async function loadFoods(scene: Phaser.Scene): Promise<void> {
  studio ??= PhotoStudio.open();
  if (!studio) return;
  for (const food of FOOD_IDS) {
    for (const cooked of [false, true]) addPhotoFrom(scene, foodKey(food, cooked), await studio.photographFood(food, cooked));
  }
  addPhotoFrom(scene, PAN_KEY, await studio.photographPan());
}
/** Nome da foto da frigideira. */
export const PAN_KEY = 'pan';
/** Nome da foto de uma comida. */
export const foodKey = (food: Food, cooked: boolean) => `food-${food}${cooked ? '-cooked' : ''}`;

/** Tudo o que muda a forma do Red, sem as cores. */
const shapeKey = ({ gender, build, hairStyle, outfit }: Look, personality: Personality) =>
  [personality, gender, build, hairStyle, ...SLOTS.map((slot) => outfit[slot]?.item ?? 'none'), outfit.cap ? 'cap' : '']
    .filter(Boolean)
    .join('-');

/** Um retângulo dentro de um quadro. */
interface Box { x: number; y: number; width: number; height: number }

/** Abaixo desta opacidade (de 0 a 255), o ponto é dado como vazio. */
const FAINT = 4;

/**
 * Menor retângulo com desenho em cada quadro. O resto é vazio e não precisa de memória. Vem de fora para dentro, uma linha
 * de cada vez, e para na primeira que tiver algo: assim só os pontos vazios das beiradas são lidos.
 */
function drawnBoxes(sheet: HTMLCanvasElement): Box[] {
  const { data, width } = sheet.getContext('2d')!.getImageData(0, 0, sheet.width, sheet.height);
  const frame = pixels(SHEET_SCALE);
  return Array.from({ length: FRAME_COUNT }, (_, i) => {
    const left = (i % SHEET_COLUMNS) * frame.width;
    const top = Math.floor(i / SHEET_COLUMNS) * frame.height;
    const drawn = (x: number, y: number) => data[((top + y) * width + left + x) * 4 + 3]! >= FAINT;
    const rowDrawn = (y: number) => {
      for (let x = 0; x < frame.width; x++) if (drawn(x, y)) return true;
      return false;
    };
    let [from, to] = [0, frame.height];
    while (from < to && !rowDrawn(from)) from++;
    while (to > from && !rowDrawn(to - 1)) to--;
    // Nada desenhado: um ponto só, para a folha continuar com um lugar para cada quadro
    if (from === to) return { x: 0, y: 0, width: 1, height: 1 };
    const columnDrawn = (x: number) => {
      for (let y = from; y < to; y++) if (drawn(x, y)) return true;
      return false;
    };
    let [start, end] = [0, frame.width];
    while (!columnDrawn(start)) start++;
    while (!columnDrawn(end - 1)) end--;
    return { x: start, y: from, width: end - start, height: to - from };
  });
}

const SHEET_WIDTH = 1024;

/**
 * Monta uma folha só com a parte desenhada de cada quadro, lado a lado. O Phaser guarda o
 * tamanho original (setTrim), e para o resto do jogo nada muda.
 * `draw` desenha o quadro com o canto do recorte em (x, y).
 */
function packSheet(
  scene: Phaser.Scene, key: string, full: { width: number; height: number }, boxes: Box[],
  draw: (context: CanvasRenderingContext2D, frame: number, box: Box, x: number, y: number) => void,
): void {
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[b]!.height - boxes[a]!.height);
  const places: { x: number; y: number }[] = [];
  let [x, y, rowHeight] = [0, 0, 0];
  for (const i of order) {
    const box = boxes[i]!;
    if (x + box.width > SHEET_WIDTH) [x, y, rowHeight] = [0, y + rowHeight + 1, 0];
    places[i] = { x, y };
    x += box.width + 1;
    rowHeight = Math.max(rowHeight, box.height);
  }
  const { context, texture } = addPhoto(scene, key, SHEET_WIDTH, y + rowHeight);
  context.imageSmoothingQuality = 'high';
  boxes.forEach((box, i) => {
    const place = places[i]!;
    context.save();
    context.beginPath();
    context.rect(place.x, place.y, box.width, box.height);
    context.clip();
    draw(context, i, box, place.x, place.y);
    context.restore();
    texture.add(i, 0, place.x, place.y, box.width, box.height)!
      .setTrim(full.width, full.height, box.x, box.y, box.width, box.height);
  });
}

/** Como o contorno, a sombra só depende da forma do Red. */
export const shadowKey = (look: Look, personality: Personality) =>
  `shadow-${shapeKey(look, personality)}`;
/** Bem pequena de propósito: ampliada, sai borrada, como sombra atrás de plástico. */
const SHADOW_RESOLUTION = 0.4;

/** Os quadros que têm silhueta: parado, no elevador ou no banheiro, sentado ou no banho. */
const SHADOW_FRAMES = Array.from({ length: FRAME_COUNT }, (_, i) => i)
  .filter((frame) => (frame >= CLIPS.ride.start && frame < CLIPS.ride.start + CLIPS.ride.length) || isShadowOnly(frame));

/** Silhueta escura desses quadros, vista através da parede do cano ou da garrafa. */
function addShadow(scene: Phaser.Scene, key: string, sheet: HTMLCanvasElement): void {
  if (scene.textures.exists(key)) return;
  const from = pixels(SHEET_SCALE);
  const to = pixels(SHADOW_RESOLUTION);
  const { canvas, context, texture } = addPhoto(scene, key, to.width * SHADOW_FRAMES.length, to.height);
  context.imageSmoothingQuality = 'high';
  SHADOW_FRAMES.forEach((frame, i) => {
    context.drawImage(
      sheet,
      (frame % SHEET_COLUMNS) * from.width, Math.floor(frame / SHEET_COLUMNS) * from.height,
      from.width, from.height,
      i * to.width, 0, to.width, to.height,
    );
    texture.add(frame, 0, i * to.width, 0, to.width, to.height);
  });
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = '#1c0a10';
  context.fillRect(0, 0, canvas.width, canvas.height);
}

/** Uma folha por vez: evita um pico de memória ao abrir o aquário cheio. */
let queue: Promise<unknown> = Promise.resolve();
const loading = new Map<string, Promise<string>>();

/** Fotografa e monta a folha de um visual. */
async function build(scene: Phaser.Scene, key: string, look: Look, personality: Personality): Promise<string> {
  const sheet = await photograph(look, personality, 'full');
  addShadow(scene, shadowKey(look, personality), sheet);
  const frame = pixels(SHEET_SCALE);
  const boxes = drawnBoxes(sheet).map((box, i) => (isShadowOnly(i) ? { x: 0, y: 0, width: 1, height: 1 } : box));
  packSheet(scene, key, frame, boxes, (context, i, box, x, y) => {
    context.drawImage(
      sheet,
      (i % SHEET_COLUMNS) * frame.width + box.x, Math.floor(i / SHEET_COLUMNS) * frame.height + box.y,
      box.width, box.height, x, y, box.width, box.height,
    );
  });
  return key;
}

/**
 * Prepara a folha de um Red e devolve o nome da textura.
 * Quem tem o mesmo visual e personalidade divide a mesma folha.
 */
export function loadResidentSheet(scene: Phaser.Scene, look: Look, personality: Personality): Promise<string> {
  const colors = [look.skin, look.hair, ...SLOTS.map((slot) => look.outfit[slot]?.color ?? ''), look.outfit.cap ?? ''];
  const key = ['resident', shapeKey(look, personality), ...colors].join('-');
  const existing = loading.get(key);
  if (existing) return existing;
  const result = queue.then(() => build(scene, key, look, personality));
  queue = result.catch(() => undefined);
  loading.set(key, result);
  return result;
}

/** Roupas do dia fotografadas por corpo, contando a primeira. Ver `affordable`. */
const DAY_OUTFITS = 2;
const albums = new Map<string, Outfit[]>();

/**
 * A roupa que este modo mostra. Cada visual custa uns 2 MB e alguns segundos de um processador fraco,
 * e o sorteio do dia tem centenas de combinações por corpo. Por isso, Reds do mesmo corpo se
 * revezam entre poucas roupas: `current` é a que ele usava antes, para a próxima ser outra. O
 * pijama é um só. No 3D, em que roupa não custa nada, vale sempre a sorteada.
 */
export function affordable(look: Look, personality: Personality, current: Outfit | null): Look {
  const { gender, build, hairStyle, skin, hair, outfit } = look;
  if (outfit.cap) return look;
  const body = [personality, gender, build, hairStyle, skin, hair].join('-');
  const album = albums.get(body) ?? [];
  albums.set(body, album);
  const same = album.find((other) => SLOTS.every((slot) => (
    other[slot]?.item === outfit[slot]?.item && other[slot]?.color === outfit[slot]?.color)));
  // A roupa com que o jogador criou o Red aparece sempre.
  if (!same && (!current || album.length < DAY_OUTFITS)) album.push(outfit);
  else if (!same) return { ...look, outfit: album[(album.indexOf(current!) + 1) % album.length]! };
  return same ? { ...look, outfit: same } : look;
}

/** Espessura do contorno, em unidades do Red. */
const OUTLINE_WIDTH = 1.6;

/** O contorno só depende da forma, e não das cores do Red. */
export const outlineKey = (look: Look, personality: Personality) =>
  `outline-${shapeKey(look, personality)}`;

/** O contorno pronto. */
interface Outline {
  key: string;
  /** Pixels da imagem por unidade do Red. */
  scale: number;
  originY: number;
}

/**
 * Folha com a silhueta engordada de cada quadro. Desenhada atrás do Red, só a
 * borda aparece. Feita com imagem, e não com efeito do Phaser, para valer no modo Canvas.
 */
export async function loadOutline(scene: Phaser.Scene, look: Look, personality: Personality): Promise<Outline> {
  const key = outlineKey(look, personality);
  const scale = SHEET_SCALE;
  const to = pixels(scale);
  const radius = OUTLINE_WIDTH * scale;
  const pad = Math.ceil(radius) + 1;
  const width = to.width + pad * 2;
  const height = to.height + pad * 2;
  const outline = { key, scale, originY: (pad + GROUND * scale) / height };

  const canvas = await photograph(look, personality, 'plain');
  if (scene.textures.exists(key)) return outline;
  const boxes = drawnBoxes(canvas)
    .map((box) => ({ ...box, width: box.width + pad * 2, height: box.height + pad * 2 }));
  const context = canvas.getContext('2d')!;
  // Pinta só onde já existe Red.
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = SELECTION_COLOR;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const COPIES = 16;
  packSheet(scene, key, { width, height }, boxes, (target, i, box, x, y) => {
    // Cópias deslocadas em círculo engordam a silhueta por igual.
    for (let copy = 0; copy < COPIES; copy++) {
      const angle = (copy / COPIES) * Math.PI * 2;
      target.drawImage(
        canvas,
        (i % SHEET_COLUMNS) * to.width, Math.floor(i / SHEET_COLUMNS) * to.height,
        to.width, to.height,
        x - box.x + pad + Math.cos(angle) * radius, y - box.y + pad + Math.sin(angle) * radius,
        to.width, to.height,
      );
    }
  });
  return outline;
}
