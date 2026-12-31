import type Phaser from 'phaser';

// No modo sem placa de vídeo, tudo na tela é foto: uma imagem pronta, guardada em um canvas, que o Phaser copia.

/** O canvas, o "pincel" dele (`context`) e o nome com que o Phaser o conhece (`texture`). */
interface Photo { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D; texture: Phaser.Textures.Texture }

/**
 * Cria uma foto em branco com o nome `key`, para pintar por cima.
 *
 * Não usa o `createCanvas` do Phaser de propósito: ele guarda, para sempre, uma segunda cópia de todos os pontos de cada
 * imagem, para quem quiser lê-los um a um. Aqui ninguém lê, e isso dobraria a memória do jogo.
 */
export function addPhoto(scene: Phaser.Scene, key: string, width: number, height: number): Photo {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return addPhotoFrom(scene, key, canvas);
}

/** O mesmo, com um canvas já pintado. */
export function addPhotoFrom(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement): Photo {
  // Quem copia é o processador: a imagem precisa ficar na memória comum, e não na da placa de vídeo
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const texture = scene.textures.create(key, canvas as unknown as HTMLImageElement[], canvas.width, canvas.height);
  if (!context || !texture) throw new Error(`Não foi possível criar a imagem ${key}`);
  // O quadro que vale pela imagem inteira
  texture.add('__BASE', 0, 0, 0, canvas.width, canvas.height);
  return { canvas, context, texture };
}

/** O canvas de uma foto já criada. */
export const canvasOf = (scene: Phaser.Scene, key: string) => scene.textures.get(key).getSourceImage() as HTMLCanvasElement;

/** Um ponto do degradê: posição, de 0 a 1, e cor. */
export type Stop = readonly [position: number, color: string];

/** Pinta em degradê, do canto de cima à esquerda até (x, y). */
export function fillGradient(context: CanvasRenderingContext2D, x: number, y: number, stops: readonly Stop[]): void {
  const gradient = context.createLinearGradient(0, 0, x, y);
  for (const [position, color] of stops) gradient.addColorStop(position, color);
  context.fillStyle = gradient;
}

/** Faixa em degradê de poucos pixels, para ser esticada. */
export function addGradient(scene: Phaser.Scene, key: string, vertical: boolean, stops: readonly Stop[]): void {
  const [width, height] = vertical ? [4, 64] : [64, 4];
  const { context } = addPhoto(scene, key, width, height);
  fillGradient(context, vertical ? 0 : width, vertical ? height : 0, stops);
  context.fillRect(0, 0, width, height);
}
