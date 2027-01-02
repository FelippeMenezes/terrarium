import type Phaser from 'phaser';
import { FOOD_IDS, type Food } from '../../sim/residents/food.ts';
import { SLOTS } from '../../sim/residents/wardrobe.ts';
import type { Look } from '../../sim/types.ts';
import { loadImage } from '../files.ts';
import {
  CHARACTER_SCALE, CLIPS, FRAME_HEIGHT, FRAME_WIDTH, GROUND, isShadowOnly, moodIn, PART_FRAMES, SELECTION_COLOR, SHEET_COLUMNS,
  type SheetPart,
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

/** O canto da foto de número `index` em uma folha. */
const cellAt = (index: number) => {
  const { width, height } = pixels(SHEET_SCALE);
  return { x: (index % SHEET_COLUMNS) * width, y: Math.floor(index / SHEET_COLUMNS) * height };
};

let studio: PhotoStudio | null | undefined;

/** As fotos de uma folha (PART_FRAMES), uma depois da outra. */
async function photograph(look: Look, part: SheetPart, shot: Shot): Promise<HTMLCanvasElement> {
  studio ??= PhotoStudio.open();
  const frames = PART_FRAMES[part];
  if (studio) return studio.photograph(look, moodIn(part), shot, frames);
  // Sem WebGL nenhum, nem o imitado: fotos prontas de cada corpo, com uma roupa e um jeito só.
  const image = await loadImage(`characters/${figureOf(look)}.webp`);
  const { width, height } = pixels(SHEET_SCALE);
  const canvas = document.createElement('canvas');
  canvas.width = width * SHEET_COLUMNS;
  canvas.height = height * Math.ceil(frames.length / SHEET_COLUMNS);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  frames.forEach((frame, i) => {
    const [from, to] = [cellAt(frame), cellAt(i)];
    context.drawImage(image, from.x, from.y, width, height, to.x, to.y, width, height);
  });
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
const shapeKey = ({ gender, build, hairStyle, outfit, pregnant, grin, noUniform }: Look, part: SheetPart) =>
  [part, ...(pregnant ? ['pregnant'] : []), ...(grin ? ['grin'] : []), ...(noUniform ? ['plain'] : []), gender, build, hairStyle, ...SLOTS.map((slot) => outfit[slot]?.item ?? 'none')].join('-');

/** Um retângulo dentro de um quadro. */
interface Box { x: number; y: number; width: number; height: number }

/** Abaixo desta opacidade (de 0 a 255), o ponto é dado como vazio. */
const FAINT = 4;

/**
 * Menor retângulo com desenho em cada quadro. O resto é vazio e não precisa de memória. Vem de fora para dentro, uma linha
 * de cada vez, e para na primeira que tiver algo: assim só os pontos vazios das beiradas são lidos.
 */
function drawnBoxes(sheet: HTMLCanvasElement, count: number): Box[] {
  const { data, width } = sheet.getContext('2d')!.getImageData(0, 0, sheet.width, sheet.height);
  const frame = pixels(SHEET_SCALE);
  return Array.from({ length: count }, (_, i) => {
    const { x: left, y: top } = cellAt(i);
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
 * `frames`: o número de cada quadro, na mesma ordem de `boxes`. `draw` desenha um, com o canto do recorte em (x, y).
 */
function packSheet(
  scene: Phaser.Scene, key: string, full: { width: number; height: number }, frames: readonly number[], boxes: Box[],
  draw: (context: CanvasRenderingContext2D, index: number, box: Box, x: number, y: number) => void,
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
    texture.add(frames[i]!, 0, place.x, place.y, box.width, box.height)!
      .setTrim(full.width, full.height, box.x, box.y, box.width, box.height);
  });
}

/** Como o contorno, a sombra só depende da forma do Red. */
export const shadowKey = (look: Look, part: SheetPart) => `shadow-${shapeKey(look, part)}`;
/** Bem pequena de propósito: ampliada, sai borrada, como sombra atrás de plástico. */
const SHADOW_RESOLUTION = 0.4;

/** Os quadros que têm silhueta: parado, no elevador ou no banheiro, sentado ou no banho. */
const hasShadow = (frame: number) =>
  (frame >= CLIPS.ride.start && frame < CLIPS.ride.start + CLIPS.ride.length) || isShadowOnly(frame);

/** Silhueta escura desses quadros, vista através da parede do cano ou da garrafa. */
function addShadow(scene: Phaser.Scene, key: string, part: SheetPart, sheet: HTMLCanvasElement): void {
  if (scene.textures.exists(key)) return;
  const from = pixels(SHEET_SCALE);
  const to = pixels(SHADOW_RESOLUTION);
  const frames = PART_FRAMES[part].flatMap((frame, cell) => (hasShadow(frame) ? [{ frame, cell }] : []));
  const { canvas, context, texture } = addPhoto(scene, key, to.width * frames.length, to.height);
  context.imageSmoothingQuality = 'high';
  frames.forEach(({ frame, cell }, i) => {
    const { x, y } = cellAt(cell);
    context.drawImage(sheet, x, y, from.width, from.height, i * to.width, 0, to.width, to.height);
    texture.add(frame, 0, i * to.width, 0, to.width, to.height);
  });
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = '#1c0a10';
  context.fillRect(0, 0, canvas.width, canvas.height);
}

/** Uma folha por vez: evita um pico de memória ao abrir o aquário cheio. */
let queue: Promise<unknown> = Promise.resolve();
const loading = new Map<string, Promise<string>>();

/** Fotografa e monta uma folha de um visual. */
async function build(scene: Phaser.Scene, key: string, look: Look, part: SheetPart): Promise<string> {
  const sheet = await photograph(look, part, 'full');
  // No elevador e no banheiro ninguém trabalha nem namora: a sombra dessas folhas nunca aparece
  if (part !== 'dissatisfied' && part !== 'romance') addShadow(scene, shadowKey(look, part), part, sheet);
  const frames = PART_FRAMES[part];
  const boxes = drawnBoxes(sheet, frames.length)
    .map((box, i) => (isShadowOnly(frames[i]!) ? { x: 0, y: 0, width: 1, height: 1 } : box));
  packSheet(scene, key, pixels(SHEET_SCALE), frames, boxes, (context, i, box, x, y) => {
    const cell = cellAt(i);
    context.drawImage(sheet, cell.x + box.x, cell.y + box.y, box.width, box.height, x, y, box.width, box.height);
  });
  return key;
}

/**
 * Prepara uma folha de um Red e devolve o nome da textura.
 * Quem tem o mesmo visual divide as mesmas folhas.
 */
export function loadResidentSheet(scene: Phaser.Scene, look: Look, part: SheetPart): Promise<string> {
  const colors = [look.skin, look.hair, look.hairTips ?? look.hair, look.eyes ?? 'brown', ...SLOTS.map((slot) => look.outfit[slot]?.color ?? 'none')];
  const key = ['resident', shapeKey(look, part), ...colors].join('-');
  const existing = loading.get(key);
  if (existing) return existing;
  const result = queue.then(() => build(scene, key, look, part));
  queue = result.catch(() => undefined);
  loading.set(key, result);
  return result;
}

/** Espessura do contorno, em unidades do Red. */
const OUTLINE_WIDTH = 1.6;

/** O contorno só depende da forma, e não das cores do Red. */
export const outlineKey = (look: Look, part: SheetPart) => `outline-${shapeKey(look, part)}`;

/** O contorno pronto. */
export interface Outline {
  key: string;
  /** Pixels da imagem por unidade do Red. */
  scale: number;
  originY: number;
}

/**
 * Folha com a silhueta engordada de cada quadro de uma das folhas do Red. Desenhada atrás do Red, só a
 * borda aparece. Feita com imagem, e não com efeito do Phaser, para valer no modo Canvas.
 */
export async function loadOutline(scene: Phaser.Scene, look: Look, part: SheetPart): Promise<Outline> {
  const key = outlineKey(look, part);
  const scale = SHEET_SCALE;
  const to = pixels(scale);
  const radius = OUTLINE_WIDTH * scale;
  const pad = Math.ceil(radius) + 1;
  const width = to.width + pad * 2;
  const height = to.height + pad * 2;
  const outline = { key, scale, originY: (pad + GROUND * scale) / height };

  const canvas = await photograph(look, part, 'plain');
  if (scene.textures.exists(key)) return outline;
  const boxes = drawnBoxes(canvas, PART_FRAMES[part].length)
    .map((box) => ({ ...box, width: box.width + pad * 2, height: box.height + pad * 2 }));
  const context = canvas.getContext('2d')!;
  // Pinta só onde já existe Red.
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = SELECTION_COLOR;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const COPIES = 16;
  packSheet(scene, key, { width, height }, PART_FRAMES[part], boxes, (target, i, box, x, y) => {
    const cell = cellAt(i);
    // Cópias deslocadas em círculo engordam a silhueta por igual.
    for (let copy = 0; copy < COPIES; copy++) {
      const angle = (copy / COPIES) * Math.PI * 2;
      target.drawImage(
        canvas,
        cell.x, cell.y, to.width, to.height,
        x - box.x + pad + Math.cos(angle) * radius, y - box.y + pad + Math.sin(angle) * radius,
        to.width, to.height,
      );
    }
  });
  return outline;
}
