import type Phaser from 'phaser';
import type { Look, Personality } from '../sim/types';
import {
  BAKED_RESOLUTION, CHARACTER_SCALE, CLIPS, FRAME_COUNT, FRAME_HEIGHT, FRAME_WIDTH, GROUND, SHEET_COLUMNS,
} from './characters';

// Só para PCs sem placa de vídeo. Cada boneco vem em duas imagens, geradas por "npm run bake":
//   shade: a luz e a sombra do modelo 3D, com pele, cabelo e roupa em branco
//   mask:  onde fica cada parte (vermelho = pele, verde = cabelo, azul = roupa)
// Juntando as duas com as cores escolhidas, 16 modelos viram milhares de combinações.

/** Tom em que a cor aparece cheia. Acima dele, caminha para o branco (brilho). */
const FULL_COLOR = 0.7;

const pixels = (scale: number) => ({
  width: Math.round(FRAME_WIDTH * scale),
  height: Math.round(FRAME_HEIGHT * scale),
});

async function loadCanvas(name: string) {
  const source = new Image();
  source.src = `${import.meta.env.BASE_URL}characters/${name}.webp`;
  await source.decode();
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(source, 0, 0);
  return { canvas, context };
}

async function readImage(name: string): Promise<{ canvas: HTMLCanvasElement; image: ImageData }> {
  const { canvas, context } = await loadCanvas(name);
  return { canvas, image: context.getImageData(0, 0, canvas.width, canvas.height) };
}

// A imagem já sai no tamanho exato: ampliar a cada quadro custa caro.
const SHEET_SCALE = CHARACTER_SCALE;

/** Tabela pronta de 256 tons para cada canal da cor: evita refazer a conta por pixel. */
function toneTable(color: string): Uint8ClampedArray[] {
  return [1, 3, 5].map((offset) => {
    const channel = parseInt(color.slice(offset, offset + 2), 16);
    return Uint8ClampedArray.from({ length: 256 }, (_, i) => {
      const tone = i / 255;
      return tone < FULL_COLOR
        ? (channel * tone) / FULL_COLOR
        : channel + ((255 - channel) * (tone - FULL_COLOR)) / (1 - FULL_COLOR);
    });
  });
}

function paint(shade: Uint8ClampedArray, mask: Uint8ClampedArray, look: Look): void {
  const tables = [toneTable(look.skin), toneTable(look.hair), toneTable(look.shirt)];
  for (let i = 0; i < shade.length; i += 4) {
    const skin = mask[i]!;
    const hair = mask[i + 1]!;
    const shirt = mask[i + 2]!;
    const rest = 255 - skin - hair - shirt;
    if (shade[i + 3] === 0 || rest === 255) continue;
    for (let c = 0; c < 3; c++) {
      const tone = shade[i + c]!;
      shade[i + c] =
        (tables[0]![c]![tone]! * skin +
          tables[1]![c]![tone]! * hair +
          tables[2]![c]![tone]! * shirt +
          tone * rest) / 255;
    }
  }
}

interface Box { x: number; y: number; width: number; height: number }

/** Menor retângulo com desenho em cada quadro. O resto é vazio e não precisa de memória. */
function drawnBoxes({ data, width }: ImageData): Box[] {
  const frame = pixels(BAKED_RESOLUTION);
  return Array.from({ length: FRAME_COUNT }, (_, i) => {
    const left = (i % SHEET_COLUMNS) * frame.width;
    const top = Math.floor(i / SHEET_COLUMNS) * frame.height;
    let [x0, y0, x1, y1] = [frame.width, frame.height, 0, 0];
    for (let y = 0; y < frame.height; y++) {
      for (let x = 0; x < frame.width; x++) {
        if (data[((top + y) * width + left + x) * 4 + 3]! < 4) continue;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x + 1);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y + 1);
      }
    }
    return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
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
  const texture = scene.textures.createCanvas(key, SHEET_WIDTH, y + rowHeight);
  if (!texture) throw new Error(`Não foi possível criar a textura ${key}`);
  texture.context.imageSmoothingQuality = 'high';
  boxes.forEach((box, i) => {
    const place = places[i]!;
    texture.context.save();
    texture.context.beginPath();
    texture.context.rect(place.x, place.y, box.width, box.height);
    texture.context.clip();
    draw(texture.context, i, box, place.x, place.y);
    texture.context.restore();
    texture.add(i, 0, place.x, place.y, box.width, box.height)!
      .setTrim(full.width, full.height, box.x, box.y, box.width, box.height);
  });
  texture.refresh();
}

/** Recorte equivalente em outra escala, com uma folga em volta. */
const scaleBox = (box: Box, scale: number, padding: number): Box => {
  const x = Math.floor(box.x * scale);
  const y = Math.floor(box.y * scale);
  return {
    x, y,
    width: Math.ceil((box.x + box.width) * scale) - x + padding * 2,
    height: Math.ceil((box.y + box.height) * scale) - y + padding * 2,
  };
};

/** Como o contorno, a sombra só depende da forma do boneco. */
export const shadowKey = (look: Look, personality: Personality) =>
  `shadow-${personality}-${look.hairStyle}`;
/** Bem pequena de propósito: ampliada, sai borrada, como sombra atrás de plástico. */
const SHADOW_RESOLUTION = 0.4;

/** Silhueta escura dos quadros do elevador, vista através da parede do cano. */
function addShadow(scene: Phaser.Scene, key: string, mask: HTMLCanvasElement): void {
  if (scene.textures.exists(key)) return;
  const from = pixels(BAKED_RESOLUTION);
  const to = pixels(SHADOW_RESOLUTION);
  const { start, length } = CLIPS.ride;
  const texture = scene.textures.createCanvas(key, to.width * length, to.height);
  if (!texture) throw new Error(`Não foi possível criar a textura ${key}`);
  const { context } = texture;
  context.imageSmoothingQuality = 'high';
  for (let i = 0; i < length; i++) {
    const frame = start + i;
    context.drawImage(
      mask,
      (frame % SHEET_COLUMNS) * from.width, Math.floor(frame / SHEET_COLUMNS) * from.height,
      from.width, from.height,
      i * to.width, 0, to.width, to.height,
    );
    texture.add(frame, 0, i * to.width, 0, to.width, to.height);
  }
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = '#1c0a10';
  context.fillRect(0, 0, texture.width, texture.height);
  texture.refresh();
}

/** Uma folha por vez: evita um pico de memória ao abrir o aquário cheio. */
let queue: Promise<unknown> = Promise.resolve();
const loading = new Map<string, Promise<string>>();

async function build(
  scene: Phaser.Scene, key: string, look: Look, personality: Personality,
): Promise<string> {
  const name = `${personality}-${look.hairStyle}`;
  const [shade, mask] = await Promise.all([readImage(`${name}-shade`), readImage(`${name}-mask`)]);
  paint(shade.image.data, mask.image.data, look);
  shade.canvas.getContext('2d')!.putImageData(shade.image, 0, 0);

  addShadow(scene, shadowKey(look, personality), mask.canvas);

  const from = pixels(BAKED_RESOLUTION);
  const to = pixels(SHEET_SCALE);
  const boxes = drawnBoxes(shade.image).map((box) => scaleBox(box, SHEET_SCALE / BAKED_RESOLUTION, 0));
  packSheet(scene, key, to, boxes, (context, i, box, x, y) => {
    context.drawImage(
      shade.canvas,
      (i % SHEET_COLUMNS) * from.width, Math.floor(i / SHEET_COLUMNS) * from.height,
      from.width, from.height,
      x - box.x, y - box.y, to.width, to.height,
    );
  });
  return key;
}

/**
 * Prepara a folha de um boneco e devolve o nome da textura.
 * Quem tem o mesmo visual e personalidade divide a mesma folha.
 */
export function loadResidentSheet(
  scene: Phaser.Scene, look: Look, personality: Personality,
): Promise<string> {
  const key = ['resident', personality, look.hairStyle, look.skin, look.hair, look.shirt].join('-');
  const existing = loading.get(key);
  if (existing) return existing;
  const result = queue.then(() => build(scene, key, look, personality));
  queue = result.catch(() => undefined);
  loading.set(key, result);
  return result;
}

const OUTLINE_COLOR = '#ffe27a';
/** Espessura do contorno, em unidades do boneco. */
const OUTLINE_WIDTH = 1.6;

/** O contorno só depende da forma, e não das cores do boneco. */
export const outlineKey = (look: Look, personality: Personality) =>
  `outline-${personality}-${look.hairStyle}`;

export interface Outline {
  key: string;
  /** Pixels da imagem por unidade do boneco. */
  scale: number;
  originY: number;
}

/**
 * Folha com a silhueta engordada de cada quadro. Desenhada atrás do boneco, só a
 * borda aparece. Feita com imagem, e não com efeito do Phaser, para valer no modo Canvas.
 */
export async function loadOutline(
  scene: Phaser.Scene, look: Look, personality: Personality,
): Promise<Outline> {
  const key = outlineKey(look, personality);
  const scale = SHEET_SCALE;
  const from = pixels(BAKED_RESOLUTION);
  const to = pixels(scale);
  const radius = OUTLINE_WIDTH * scale;
  const pad = Math.ceil(radius) + 1;
  const width = to.width + pad * 2;
  const height = to.height + pad * 2;
  const outline = { key, scale, originY: (pad + GROUND * scale) / height };

  const { canvas, context } = await loadCanvas(`${personality}-${look.hairStyle}-mask`);
  if (scene.textures.exists(key)) return outline;
  const boxes = drawnBoxes(context.getImageData(0, 0, canvas.width, canvas.height))
    .map((box) => scaleBox(box, scale / BAKED_RESOLUTION, pad));
  // Pinta só onde já existe boneco.
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = OUTLINE_COLOR;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const COPIES = 16;
  packSheet(scene, key, { width, height }, boxes, (target, i, box, x, y) => {
    // Cópias deslocadas em círculo engordam a silhueta por igual.
    for (let copy = 0; copy < COPIES; copy++) {
      const angle = (copy / COPIES) * Math.PI * 2;
      target.drawImage(
        canvas,
        (i % SHEET_COLUMNS) * from.width, Math.floor(i / SHEET_COLUMNS) * from.height,
        from.width, from.height,
        x - box.x + pad + Math.cos(angle) * radius, y - box.y + pad + Math.sin(angle) * radius,
        to.width, to.height,
      );
    }
  });
  return outline;
}
