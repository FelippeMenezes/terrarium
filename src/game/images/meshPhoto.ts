import type Phaser from 'phaser';
import type { MeshBuilder, MeshPart } from '../webgl/Mesh.ts';
import { addPhoto } from './photo.ts';

// Fotografa uma malha do modo 3D para o modo de imagens: pinta os triângulos em um canvas, ponto a ponto, com a profundidade de cada um. Só
// ordená-los do fundo para a frente deixaria as juntas de um robô aparecerem através da casca. É lento demais para todo quadro: quem usa guarda a
// foto de cada posição.

/** Pontos da imagem por unidade do mapa. */
export const SCALE = 2;
/** Quantas vezes maior a foto é pintada, antes de ser reduzida. */
const SMOOTH = 2;
/** A camada do Phaser para algo a esta profundidade: pouco mais ao fundo que o Red diante dele. */
export const layerAt = (depth: number) => 10 - (depth + 3) / 100;

/** Um ponto da malha na sala: x a partir do meio da sala, altura e profundidade. */
export type Place = (at: number) => { x: number; y: number; depth: number };
/** Um triângulo na sala. */
export interface Face { points: ReturnType<Place>[]; color: [red: number, green: number, blue: number] }
/** Uma foto pronta: o nome dela e o canto de cima, à esquerda, no mapa. */
export interface Shot { key: string; left: number; top: number }

/** As faces de um pedaço da malha, com a cor média de cada uma. */
export function facesOf({ indices, colors }: MeshBuilder, part: MeshPart, place: Place, light = 1): Face[] {
  const faces: Face[] = [];
  for (let i = part.first; i < part.first + part.count; i += 3) {
    const corners = indices.slice(i, i + 3);
    const points = corners.map(place);
    const [red, green, blue] = [0, 1, 2].map((channel) => Math.round((corners.reduce((sum, at) => sum + colors[at * 4 + channel]!, 0) / 3) * light));
    faces.push({ points, color: [red!, green!, blue!] });
  }
  return faces;
}

/** Cria a foto destas faces. `screen`: onde cada ponto aparece no mapa. `extra`: outros pontos do mapa que precisam caber nela. */
export function addMeshPhoto(
  scene: Phaser.Scene, key: string, faces: readonly Face[], screen: (point: ReturnType<Place>) => { x: number; y: number },
  extra: readonly { x: number; y: number }[] = [],
): { shot: Shot; context: CanvasRenderingContext2D } {
  const shapes = faces.map(({ points, color }) => ({ color, points: points.map((one) => ({ ...screen(one), depth: one.depth })) }));
  const all = [...shapes.flatMap(({ points }) => points), ...extra];
  const [xs, ys] = [all.map((point) => point.x), all.map((point) => point.y)];
  const [left, top] = [Math.min(...xs) - 1, Math.min(...ys) - 1];
  const { context } = addPhoto(scene, key, Math.ceil((Math.max(...xs) + 1 - left) * SCALE), Math.ceil((Math.max(...ys) + 1 - top) * SCALE));
  const { canvas: { width, height } } = context;
  // Pintada maior e reduzida: é o que deixa a beirada macia
  context.imageSmoothingQuality = 'high';
  context.drawImage(paintFaces(shapes, left, top, width * SMOOTH, height * SMOOTH), 0, 0, width, height);
  return { shot: { key, left, top }, context };
}

/** Põe a foto na imagem. */
export function show(image: Phaser.GameObjects.Image, { key, left, top }: Shot): void {
  if (image.texture.key !== key) image.setTexture(key).setScale(1 / SCALE);
  image.setPosition(left, top);
}

/** Pinta os triângulos. Em cada ponto fica o que está mais perto do vidro, como na placa de vídeo (z-buffer). */
function paintFaces(
  faces: readonly { points: readonly { x: number; y: number; depth: number }[]; color: Face['color'] }[],
  left: number, top: number, width: number, height: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(width, height);
  const nearest = new Float32Array(width * height).fill(Infinity);
  const zoom = SCALE * SMOOTH;
  for (const { points, color } of faces) {
    const [a, b, c] = points.map(({ x, y, depth }) => ({ x: (x - left) * zoom, y: (y - top) * zoom, depth })) as [Corner, Corner, Corner];
    const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
    if (Math.abs(area) < 1e-6) continue;
    const [right, bottom] = [Math.min(width - 1, Math.max(a.x, b.x, c.x)), Math.min(height - 1, Math.max(a.y, b.y, c.y))];
    for (let y = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))); y <= bottom; y++) {
      for (let x = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))); x <= right; x++) {
        const [px, py] = [x + 0.5, y + 0.5];
        // O quanto o ponto é de cada canto; negativo = fora do triângulo
        const ofB = ((px - a.x) * (c.y - a.y) - (c.x - a.x) * (py - a.y)) / area;
        const ofC = ((b.x - a.x) * (py - a.y) - (px - a.x) * (b.y - a.y)) / area;
        if (ofB < 0 || ofC < 0 || ofB + ofC > 1) continue;
        const depth = a.depth + (b.depth - a.depth) * ofB + (c.depth - a.depth) * ofC;
        const at = y * width + x;
        if (depth >= nearest[at]!) continue;
        nearest[at] = depth;
        image.data.set(color, at * 4);
        image.data[at * 4 + 3] = 255;
      }
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}
interface Corner { x: number; y: number; depth: number }
