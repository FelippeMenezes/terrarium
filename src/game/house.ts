import type Phaser from 'phaser';
import { GRAVEL_HEIGHT, MAP_HEIGHT, MAP_WIDTH } from './rooms';

// A casa em volta do aquário. É desenhada bem pequena e esticada: sai desfocada, como
// fundo de fotografia, e custa pouca memória.

/** Sobra de parede em cada lado: larga o bastante para monitores widescreen. */
export const HOUSE_SIDE = 5800;
export const HOUSE_ABOVE = 1200;
/** Distância da frente do aquário até a parede: logo atrás do fundo das salas. */
export const HOUSE_DEPTH = 280;
const SCALE = 0.12;

export function houseTexture(scene: Phaser.Scene, key: string): Phaser.Textures.CanvasTexture {
  const width = MAP_WIDTH + HOUSE_SIDE * 2;
  const height = MAP_HEIGHT + HOUSE_ABOVE * 2;
  const texture = scene.textures.createCanvas(key, width * SCALE, height * SCALE);
  if (!texture) throw new Error('Não foi possível criar a textura da casa');
  const { context } = texture;
  context.scale(SCALE, SCALE);

  // Papel de parede listrado
  context.fillStyle = '#6f8f86';
  context.fillRect(0, 0, width, height);
  for (let x = 0; x < width; x += 260) {
    context.fillStyle = '#7d9d92';
    context.fillRect(x, 0, 130, height);
    context.fillStyle = 'rgba(240,225,180,0.35)';
    context.fillRect(x + 124, 0, 12, height);
  }

  // Interruptor e tomada, do tamanho de um prédio para os moradores
  const plate = (x: number, y: number, w: number, h: number) => {
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.roundRect(x + 14, y + 22, w, h, 34);
    context.fill();
    const light = context.createLinearGradient(x, y, x + w, y + h);
    light.addColorStop(0, '#fbf6e8');
    light.addColorStop(1, '#cfc6b0');
    context.fillStyle = light;
    context.beginPath();
    context.roundRect(x, y, w, h, 34);
    context.fill();
  };
  const right = HOUSE_SIDE + MAP_WIDTH + 560;
  plate(right, HOUSE_ABOVE + 900, 420, 640);
  context.fillStyle = '#b9af98';
  context.fillRect(right + 150, HOUSE_ABOVE + 1090, 120, 260);
  context.fillStyle = '#fffdf4';
  context.fillRect(right + 160, HOUSE_ABOVE + 1100, 100, 125);
  plate(right, HOUSE_ABOVE + MAP_HEIGHT - 900, 420, 420);
  context.fillStyle = '#3a342c';
  for (const x of [130, 250]) context.fillRect(right + x, HOUSE_ABOVE + MAP_HEIGHT - 750, 40, 120);

  // Desenho de criança preso com fita
  context.save();
  context.translate(HOUSE_SIDE - 1150, HOUSE_ABOVE + 1500);
  context.rotate(-0.07);
  context.fillStyle = 'rgba(0,0,0,0.25)';
  context.fillRect(16, 22, 520, 680);
  context.fillStyle = '#f6f0dd';
  context.fillRect(0, 0, 520, 680);
  context.lineWidth = 22;
  context.strokeStyle = '#d9583f';
  context.strokeRect(120, 330, 270, 230);
  context.beginPath();
  context.moveTo(90, 340);
  context.lineTo(255, 190);
  context.lineTo(420, 340);
  context.stroke();
  context.strokeStyle = '#e8b430';
  context.beginPath();
  context.arc(410, 110, 46, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = 'rgba(235,215,140,0.8)';
  context.fillRect(180, -40, 170, 80);
  context.restore();

  // Rodapé, chão e luz de abajur
  const baseboard = HOUSE_ABOVE + MAP_HEIGHT + GRAVEL_HEIGHT + 190;
  context.fillStyle = '#e9e1cd';
  context.fillRect(0, baseboard, width, 230);
  context.fillStyle = 'rgba(0,0,0,0.25)';
  context.fillRect(0, baseboard - 14, width, 14);
  context.fillStyle = '#6b4128';
  context.fillRect(0, baseboard + 230, width, height);
  const lamp = context.createRadialGradient(
    width * 0.3, height * 0.12, 200, width * 0.45, height * 0.4, height * 0.75,
  );
  lamp.addColorStop(0, 'rgba(255,225,160,0.35)');
  lamp.addColorStop(0.45, 'rgba(60,50,60,0.25)');
  lamp.addColorStop(1, 'rgba(15,15,35,0.72)');
  context.fillStyle = lamp;
  context.fillRect(0, 0, width, height);
  texture.refresh();
  return texture;
}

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
