import type { Look } from '../../sim/types.ts';
import { CHARACTER_SCALE, type Clip } from './characters.ts';
import { add, apply, figureOf, HEAD_SCALE, solve, type Vec3 } from './poses/index.ts';

// Os "z z z z" de quem dorme: saem da boca, sobem, crescem e somem. As contas ficam aqui para os
// dois modos de desenho mostrarem a mesma animação.

/** Letras no ar ao mesmo tempo, em fila. */
export const LETTERS = 4;
/** Abaixo deste zoom (pixels por unidade), a letra seria um pontinho: não vale desenhar. */
export const SNORE_ZOOM = 0.3;
/** Quanto a letra sobe até sumir. Cabe embaixo da cama de cima do beliche (há um teste). */
const RISE = 46;
const SIZE = { from: 5, to: 13 };

/** Uma letra, a partir da boca, em unidades do mapa: `y` para cima. `turn` em radianos. */
export interface Letter { x: number; y: number; size: number; turn: number; alpha: number }

/** Está dormindo, e não só se deitando? */
export const isAsleep = (clip: Clip) => clip === 'sleep' || clip === 'sleepSide';

/**
 * Escreve em `out` a letra `index` (0 a LETTERS - 1). `cycle`: o relógio do sono, um ciclo por
 * respiração. `since`: o ponto do relógio em que ele adormeceu. Devolve false para as letras que
 * teriam saído antes disso: assim, a primeira nasce na boca, e não já no ar.
 */
export function letterAt(out: Letter, index: number, cycle: number, since: number, side: number): boolean {
  const age = (cycle + index / LETTERS) % 1;
  if (cycle - age < since) return false;
  // Afasta-se da boca para um lado, balançando como uma folha ao contrário.
  out.x = side * (22 * age + 3 * Math.sin(age * 9));
  out.y = RISE * age;
  out.size = SIZE.from + (SIZE.to - SIZE.from) * age;
  out.turn = side * 0.25 * Math.sin(age * 9 + 1);
  out.alpha = Math.min(1, age / 0.08, (1 - age) / 0.3);
  return true;
}

/** Boca, a partir do meio da cabeça: a mesma que o shader pinta (`face`, em ResidentModels.ts). */
export const MOUTH: Vec3 = [0, -5.35 * HEAD_SCALE, 9.4 * HEAD_SCALE];
const mouths = new Map<string, Vec3>();

/** Onde fica a boca de quem dorme, a partir dos pés, em unidades do mapa: lado, altura e frente. */
export function mouthOf(look: Look, clip: Clip): Vec3 {
  const figure = figureOf(look);
  const key = `${figure}-${clip}`;
  let mouth = mouths.get(key);
  if (!mouth) {
    const { headAt, head } = solve(clip, 0, 'social', figure);
    const [x, y, z] = add(headAt, apply(head, MOUTH));
    mouths.set(key, mouth = [x * CHARACTER_SCALE, y * CHARACTER_SCALE, z * CHARACTER_SCALE]);
  }
  return mouth;
}

/** De ladinho, o rosto fica virado para a esquerda, e as letras saem para lá. */
export const snoreSide = (clip: Clip) => (clip === 'sleepSide' ? -1 : 1);

/** A letra: branca, com contorno escuro para aparecer também sobre a parede de papel. */
export function drawLetter(size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  context.scale(size, size);
  context.lineCap = context.lineJoin = 'round';
  for (const [width, color] of [[0.36, '#1c2f5e'], [0.17, '#ffffff']] as const) {
    context.lineWidth = width;
    context.strokeStyle = color;
    context.beginPath();
    context.moveTo(0.25, 0.23);
    context.lineTo(0.75, 0.23);
    context.lineTo(0.25, 0.77);
    context.lineTo(0.75, 0.77);
    context.stroke();
  }
  return canvas;
}
