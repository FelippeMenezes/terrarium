import type Phaser from 'phaser';

// Medidas da casa em volta do aquário (desenhada em House3D.ts) e a moldura de metal.

/** Sobra de parede em cada lado: larga o bastante para monitores widescreen. */
export const HOUSE_SIDE = 5800;
export const HOUSE_ABOVE = 1200;
/** Distância da frente do aquário até a parede: logo atrás do fundo das salas. */
export const HOUSE_DEPTH = 280;

type Stop = [position: number, color: string];

/** Faixa em degradê de poucos pixels, esticada para formar a moldura do aquário. */
export function gradientTexture(
  scene: Phaser.Scene, key: string, vertical: boolean, stops: Stop[],
): string {
  const [width, height] = vertical ? [4, 64] : [64, 4];
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) throw new Error(`Não foi possível criar a textura ${key}`);
  const gradient = texture.context.createLinearGradient(0, 0, vertical ? 0 : 64, vertical ? 64 : 0);
  for (const [position, color] of stops) gradient.addColorStop(position, color);
  texture.context.fillStyle = gradient;
  texture.context.fillRect(0, 0, width, height);
  texture.refresh();
  return key;
}
