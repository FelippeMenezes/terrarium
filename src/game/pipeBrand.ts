import { CELL_WIDTH } from '../sim/map';
import { createRandom } from '../sim/random';
import { PIPE_RADIUS } from './rooms';

// A marca dos canos: "Lince", com uma pata de lince. O mesmo cano tem três lados impressos, e
// cada andar mostra um deles. É desenhada aqui, sem arquivo de imagem, e vale para os dois modos.

export const PIPE_SIDES = 3;
/** Trecho impresso de um lado: um terço da volta (em ângulo, a partir do meio) e as alturas. */
export const PRINT = { angle: Math.PI / PIPE_SIDES, bottom: 8, top: 160 };
/** Abaixo da altura `below`, as portas ocupam as laterais: a impressão vai só até este ângulo. */
export const NARROW = { angle: 0.62, below: 106 };

const WIDTH = 2 * PRINT.angle * PIPE_RADIUS;
const HEIGHT = PRINT.top - PRINT.bottom;
const NAVY = '#16346b';
const ORANGE = '#e07a1a';

/**
 * Que lado do cano aparece em um andar. É um sorteio fixo por lugar, só de aparência: não muda ao
 * reabrir o jogo, e dois andares seguidos do mesmo cano nunca mostram o mesmo lado.
 */
export function pipeSide(x: number, floor: number): number {
  const random = createRandom(Math.floor(x / CELL_WIDTH) + 101);
  let side = Math.floor(random() * PIPE_SIDES);
  for (let i = 0; i < floor; i++) side += random() < 0.5 ? 1 : 2;
  return side % PIPE_SIDES;
}

type Context = CanvasRenderingContext2D;

/** Pata vista de baixo, com `size` de altura: quatro dedos e a almofada de três gomos. */
function paw(context: Context, x: number, y: number, size: number): void {
  context.save();
  context.translate(x, y);
  context.scale(size / 100, size / 100);
  context.fillStyle = ORANGE;
  context.beginPath();
  context.moveTo(0, -8);
  context.bezierCurveTo(17, -8, 24, 8, 34, 20);
  context.bezierCurveTo(46, 36, 32, 52, 17, 46);
  context.bezierCurveTo(10, 43, 7, 48, 0, 48);
  context.bezierCurveTo(-7, 48, -10, 43, -17, 46);
  context.bezierCurveTo(-32, 52, -46, 36, -34, 20);
  context.bezierCurveTo(-24, 8, -17, -8, 0, -8);
  context.fill();
  for (const [dx, dy, turn] of [[-38, -6, -0.5], [-15, -32, -0.14], [15, -32, 0.14], [38, -6, 0.5]] as const) {
    context.beginPath();
    context.ellipse(dx, dy, 10.5, 17, turn, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

/** Texto centralizado, com `width` de comprimento. `turn`: -90 graus = lido de baixo para cima. */
function text(context: Context, words: string, x: number, y: number, width: number, size: number, turn = 0): void {
  context.save();
  context.translate(x, y);
  context.rotate(turn);
  context.fillStyle = NAVY;
  context.font = `italic 900 ${size}px Arial, Helvetica, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  // A largura fixa compensa a diferença de fonte entre um PC e outro.
  context.scale(width / context.measureText(words).width, 1);
  context.fillText(words, 0, 0);
  context.restore();
}

/** Em unidades do mundo, com (0, 0) no meio do lado e no alto da impressão. */
const DRAWINGS: ((context: Context) => void)[] = [
  // Nome na vertical, como nos canos de verdade
  (context) => {
    paw(context, 0, 24, 34);
    text(context, 'LINCE', 1, 96, 92, 34, -Math.PI / 2);
  },
  // Nome na horizontal, acima das portas, e a especificação ao longo do cano
  (context) => {
    paw(context, -27, 27, 21);
    text(context, 'LINCE', 12, 28, 50, 19);
    text(context, 'TUBO PVC 100 mm', -8, 100, 82, 9, -Math.PI / 2);
  },
  // Pata grande
  (context) => {
    paw(context, 0, 82, 48);
    text(context, 'LINCE', 0, 118, 44, 15);
    text(context, 'TUBO PVC 100 mm', 0, 28, 62, 7);
  },
];

/** Os três lados abertos em uma folha, um ao lado do outro, com fundo transparente. */
export function drawPrints(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  DRAWINGS.forEach((draw, side) => {
    context.setTransform(width / PIPE_SIDES / WIDTH, 0, 0, height / HEIGHT, ((side + 0.5) * width) / PIPE_SIDES, 0);
    draw(context);
  });
  return canvas;
}

/**
 * Pinta um lado sobre a foto do cano, vista de frente: perto da beirada, a curva espreme o
 * desenho. `floor`: altura do piso na foto; 1 pixel = 1 unidade.
 */
export function printOnPhoto(context: Context, prints: HTMLCanvasElement, side: number, floor: number): void {
  const center = context.canvas.width / 2;
  const slice = prints.width / PIPE_SIDES;
  const reach = Math.floor(Math.sin(PRINT.angle) * PIPE_RADIUS);
  const at = (x: number) => (side + 0.5 + Math.asin(x / PIPE_RADIUS) / (2 * PRINT.angle)) * slice;
  context.save();
  // Só onde há cano: as portas são buracos na foto.
  context.globalCompositeOperation = 'source-atop';
  context.globalAlpha = 0.88;
  context.imageSmoothingQuality = 'high';
  for (let x = -reach; x < reach; x++) {
    const from = at(x);
    context.drawImage(prints, from, 0, at(x + 1) - from, prints.height, center + x, floor - PRINT.top, 1, HEIGHT);
  }
  context.restore();
}
