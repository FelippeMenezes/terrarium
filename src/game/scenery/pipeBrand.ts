import { CELL_WIDTH } from '../../sim/aquarium/map.ts';
import { createRandom } from '../../sim/random.ts';
import { PIPE_RADIUS } from './rooms.ts';

// As marcas dos canos: "Lince", com uma pata de lince, e "Amonca", com dois arcos. Cada marca tem
// três desenhos, e cada andar mostra um dos seis. É desenhada aqui, sem arquivo de imagem, e vale para os dois modos.

/** Quantos desenhos existem, das duas marcas. */
export const PIPE_SIDES = 6;
/** Trecho impresso de um lado: um terço da volta (em ângulo, a partir do meio) e as alturas. */
export const PRINT = { angle: Math.PI / 3, bottom: 8, top: 160 };
/** Abaixo da altura `below`, as portas ocupam as laterais: a impressão vai só até este ângulo. */
export const NARROW = { angle: 0.62, below: 106 };

const WIDTH = 2 * PRINT.angle * PIPE_RADIUS;
const HEIGHT = PRINT.top - PRINT.bottom;
const NAVY = '#16346b';
const ORANGE = '#e07a1a';
const BLUE = '#0b559c';
const GREEN = '#0f9a48';

/**
 * Que desenho aparece em um andar. É um sorteio fixo por lugar, só de aparência: não muda ao
 * reabrir o jogo, e dois andares seguidos do mesmo cano nunca mostram o mesmo.
 */
export function pipeSide(x: number, floor: number): number {
  const random = createRandom(Math.floor(x / CELL_WIDTH) + 101);
  let side = Math.floor(random() * PIPE_SIDES);
  for (let i = 0; i < floor; i++) side += 1 + Math.floor(random() * (PIPE_SIDES - 1));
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
function text(
  context: Context, words: string, x: number, y: number, width: number, size: number, turn = 0, color = NAVY,
): void {
  context.save();
  context.translate(x, y);
  context.rotate(turn);
  context.fillStyle = color;
  context.font = `italic 900 ${size}px Arial, Helvetica, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  // A largura fixa compensa a diferença de fonte entre um PC e outro.
  context.scale(width / context.measureText(words).width, 1);
  context.fillText(words, 0, 0);
  context.restore();
}

/** Os dois arcos da Amonca, um verde e um azul, com `width` de comprimento e (x, y) no meio. */
function arcs(context: Context, x: number, y: number, width: number): void {
  context.save();
  context.translate(x, y);
  context.scale(width / 608, width / 608);
  context.translate(-354, -120);
  context.fillStyle = GREEN;
  context.beginPath();
  context.moveTo(652, 82);
  context.bezierCurveTo(560, 30, 330, 30, 180, 75);
  context.bezierCurveTo(90, 100, 50, 130, 50, 155);
  context.bezierCurveTo(50, 180, 95, 197, 147, 198);
  context.bezierCurveTo(110, 170, 115, 140, 170, 115);
  context.bezierCurveTo(300, 55, 540, 35, 652, 82);
  context.fill();
  context.fillStyle = BLUE;
  context.beginPath();
  context.moveTo(658, 94);
  context.bezierCurveTo(590, 50, 440, 45, 300, 80);
  context.bezierCurveTo(200, 105, 158, 130, 158, 157);
  context.bezierCurveTo(158, 180, 200, 200, 245, 203);
  context.bezierCurveTo(215, 175, 215, 150, 262, 128);
  context.bezierCurveTo(380, 75, 560, 50, 658, 94);
  context.fill();
  context.restore();
}

/** Marca completa: o nome embaixo dos arcos. */
function amonca(context: Context, x: number, y: number, width: number, turn = 0): void {
  context.save();
  context.translate(x, y);
  context.rotate(turn);
  arcs(context, 0, 0, width);
  text(context, 'AMONCA', width * 0.2, width * 0.055, width * 0.66, width * 0.15, 0, BLUE);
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
  // Amonca ao longo do cano
  (context) => amonca(context, 0, 78, 126, -Math.PI / 2),
  // Amonca acima das portas, e a especificação ao longo do cano
  (context) => {
    amonca(context, 0, 30, 74);
    text(context, 'ESGOTO PVC 100 mm', 0, 100, 84, 9, -Math.PI / 2, BLUE);
  },
  // Arcos grandes, com o nome embaixo
  (context) => {
    text(context, 'ESGOTO PVC 100 mm', 0, 28, 64, 7, 0, BLUE);
    arcs(context, 0, 82, 52);
    text(context, 'AMONCA', 0, 102, 50, 14, 0, BLUE);
  },
];

/**
 * Marcas de uso de um lado: o cano é sobra de obra. Tudo some antes da borda da impressão, senão
 * o recorte dela apareceria no PVC limpo em volta.
 */
function wear(context: Context, side: number): void {
  const random = createRandom(side + 31);
  const between = (from: number, to: number) => from + (to - from) * random();
  /** Meia largura livre em uma altura da folha: embaixo, as portas ocupam as laterais. */
  const reach = (y: number) => (y > PRINT.top - NARROW.below - 6 ? NARROW.angle * PIPE_RADIUS : WIDTH / 2) - 3;
  const blot = (x: number, y: number, width: number, height: number, color: string, opacity: number) => {
    context.save();
    context.translate(x, y);
    context.scale(width, height);
    const fade = context.createRadialGradient(0, 0, 0, 0, 0, 1);
    fade.addColorStop(0, `rgba(${color},${opacity})`);
    fade.addColorStop(1, `rgba(${color},0)`);
    context.fillStyle = fade;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
  };
  const scratch = (color: string, width: number) => {
    const [y, length] = [between(8, HEIGHT - 26), between(6, 20)];
    const x = between(-1, 1) * (reach(y + length) - 5);
    const lean = between(-4, 4);
    context.strokeStyle = color;
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x + lean * 0.2, y + length * 0.5, x + lean, y + length);
    context.stroke();
  };
  context.save();
  context.lineCap = 'round';
  // Riscos que arrancaram a tinta da marca: o PVC aparece por baixo.
  context.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 16; i++) scratch('#000', between(0.4, 1.1));
  context.globalCompositeOperation = 'source-over';
  // Encardido, mais forte perto do piso
  for (let i = 0; i < 7; i++) {
    const [y, height] = [between(20, HEIGHT - 22), between(5, 11)];
    const width = between(5, 12);
    blot(between(-1, 1) * Math.max(0, reach(y + height) - width), y, width, height, '146,104,48', between(0.2, 0.36));
  }
  blot(0, HEIGHT - 14, reach(HEIGHT), 11, '138,98,48', 0.4);
  // Água suja que escorreu da emenda
  for (let i = 0; i < 4; i++) {
    const length = between(14, 38);
    blot(
      between(-0.85, 0.85) * (WIDTH / 2 - 4),
      length * 0.5 + 1,
      between(0.9, 1.9),
      length * 0.5,
      '104,80,48',
      between(0.4, 0.6),
    );
  }
  for (let i = 0; i < 12; i++) scratch(`rgba(88,80,70,${between(0.3, 0.6)})`, between(0.25, 0.6));
  context.restore();
}

/** Todos os desenhos abertos em uma folha, um ao lado do outro, com fundo transparente. */
export function drawPrints(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  DRAWINGS.forEach((draw, side) => {
    context.setTransform(width / PIPE_SIDES / WIDTH, 0, 0, height / HEIGHT, ((side + 0.5) * width) / PIPE_SIDES, 0);
    draw(context);
    wear(context, side);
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
