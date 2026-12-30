import type { Food } from '../sim/food.ts';
import { KITCHEN, KITCHEN_POSTS } from '../sim/furniture.ts';
import type { Layout, Room } from '../sim/layout';
import type { Resident } from '../sim/types';
import { smooth } from './characters.ts';

// O que se mexe na cozinha: a porta de cada geladeira, a frigideira e a cor das comidas. É só visual, como as
// rodas e os volantes: quem pega, cozinha e come, e por quanto tempo, é com a simulação.

/** Uma chapa da porta, de cantos redondos, a partir da dobradiça: x, altura, de onde a onde sai da porta e cor. */
interface Plate { from: [x: number, y: number]; to: [x: number, y: number]; out: [from: number, to: number]; round: number; color: string }
const { fridge } = KITCHEN;
const [WIDE, TALL, THICK] = [fridge.halfWidth * 2, fridge.height, fridge.door];
export const FRIDGE_DOOR = {
  width: WIDE, height: TALL, thick: THICK,
  /** Profundidade da dobradiça: a porta fechada encosta na frente da caixa. */
  depth: fridge.depth - fridge.halfDepth,
};
const RED = '#d8232a';
const inset = (by: number): Pick<Plate, 'from' | 'to'> => ({ from: [by, by + 3], to: [WIDE - by, TALL - by] });
/** Vistas de fora: a casca vermelha, mais estreita na frente, e o puxador de metal, que abraça a beirada. */
export const DOOR_OUTSIDE: Plate[] = [
  { ...inset(0.4), out: [0, THICK - 3.5], round: 13, color: RED },
  { ...inset(2.6), out: [THICK - 3.5, THICK], round: 11.5, color: RED },
  { from: [WIDE - 17, 45], to: [WIDE + 1.4, 78], out: [2, THICK + 1.6], round: 3, color: '#a7acb0' },
  { from: [WIDE - 14.5, 47], to: [WIDE - 8, 76], out: [THICK + 1.6, THICK + 2.2], round: 2, color: '#d9dcde' },
];
/** Vistas de dentro: a borracha preta, o forro branco e o bolso de baixo, com as frestas. */
export const DOOR_INSIDE: Plate[] = [
  { ...inset(3), out: [-0.4, 0], round: 11, color: '#e6e9ea' },
  { ...inset(7), out: [-1, -0.4], round: 9, color: '#17181a' },
  { ...inset(10.5), out: [-1.6, -1], round: 7, color: '#eef0f1' },
  { from: [16, 18], to: [WIDE - 16, 44], out: [-5, -1.6], round: 3, color: '#dfe3e5' },
  ...Array.from({ length: 5 }, (_, i): Plate => ({ from: [20.5 + i * 6.6, 23], to: [23.5 + i * 6.6, 38], out: [-5.4, -5], round: 1.2, color: '#9aa1a5' })),
];
/** Contorno de uma chapa, no sentido contrário ao do relógio. */
export function plateOutline({ from: [left, low], to: [right, high], round }: Plate): [x: number, y: number][] {
  const corners = [[right - round, low + round, -0.5], [right - round, high - round, 0], [left + round, high - round, 0.5], [left + round, low + round, 1]];
  return corners.flatMap(([x, y, turn]) => Array.from({ length: 5 }, (_, i): [number, number] => {
    const angle = (turn! + i / 8) * Math.PI;
    return [x! + Math.cos(angle) * round, y! + Math.sin(angle) * round];
  }));
}
type Point = [x: number, y: number];
/** Letras feitas de traços retos, de ponta a ponta, em uma casa de 1 x 1. */
const LETTERS: Record<string, [...Point, ...Point][]> = {
  A: [[0, 0, 0.5, 1], [0.5, 1, 1, 0], [0.22, 0.32, 0.78, 0.32]],
  B: [[0, 0, 0, 1], [0, 1, 0.86, 1], [0, 0.5, 1, 0.5], [0, 0, 1, 0], [0.86, 0.5, 0.86, 1], [1, 0, 1, 0.5]],
  E: [[0, 0, 0, 1], [0, 1, 1, 1], [0, 0.5, 0.85, 0.5], [0, 0, 1, 0]],
  G: [[0, 0, 0, 1], [0, 1, 1, 1], [0, 0, 1, 0], [1, 0, 1, 0.45], [0.55, 0.45, 1, 0.45]],
  L: [[0, 0, 0, 1], [0, 0, 1, 0]],
  O: [[0, 0, 0, 1], [0, 1, 1, 1], [1, 0, 1, 1], [0, 0, 1, 0]],
  R: [[0, 0, 0, 1], [0, 1, 1, 1], [1, 0.45, 1, 1], [0, 0.45, 1, 0.45], [0.45, 0.45, 1, 0]],
  S: [[0, 1, 1, 1], [0, 0.5, 0, 1], [0, 0.5, 1, 0.5], [1, 0, 1, 0.5], [0, 0, 1, 0]],
};
/** Marca de brincadeira, em letras de metal, no alto da porta. */
const NAME = { text: 'BRASGELO', x: WIDE / 2, y: 98, letter: [4.2, 6.2], step: 6.6 } as const;
/**
 * O nome da geladeira, em pedaços de 4 cantos: primeiro o contorno escuro e, por cima, o prateado. São formas, e não uma
 * imagem, porque a porta se mexe e é desenhada assim nos dois modos.
 */
export const DOOR_NAME: { outline: Point[]; out: [from: number, to: number]; color: string }[] = ([
  { thick: 2.5, out: [THICK, THICK + 0.5], color: '#4d5357' },
  { thick: 1.35, out: [THICK + 0.5, THICK + 1], color: '#e4e7e9' },
] as const).flatMap(({ thick, out, color }) => [...NAME.text].flatMap((letter, i) => LETTERS[letter]!.map((stroke) => {
  const [wide, tall] = NAME.letter;
  const left = NAME.x + (i - (NAME.text.length - 1) / 2) * NAME.step - wide / 2;
  const [ax, ay, bx, by] = [left + stroke[0] * wide, NAME.y + stroke[1] * tall, left + stroke[2] * wide, NAME.y + stroke[3] * tall];
  const reach = thick / 2 / Math.hypot(bx - ax, by - ay);
  // Meio traço para a frente (u) e meio para o lado (v)
  const [ux, uy] = [(bx - ax) * reach, (by - ay) * reach];
  const outline: Point[] = [
    [ax - ux + uy, ay - uy - ux], [bx + ux + uy, by + uy - ux], [bx + ux - uy, by + uy + ux], [ax - ux - uy, ay - uy + ux],
  ];
  return { outline, out: [...out], color };
})));
/** Até onde a porta abre, em radianos. Mais que isso, ela atravessaria a parede lateral. */
const WIDEST = 1.45;
/** Em quantos milissegundos ela acompanha a mão. */
const FOLLOW = 90;

export interface FridgeDoor {
  room: Room;
  /** Dobradiça, no mapa. */
  x: number;
  floor: number;
  /** Quanto está aberta, em radianos. */
  angle: number;
}
type Visitor = Pick<Resident, 'spot' | 'state' | 'targetX' | 'targetFloor' | 'remaining'>;

/** Ponto da visita à geladeira, de 0 a 1. `seconds`: quanto ela dura (FRIDGE_SECONDS). */
export const fridgeVisit = ({ remaining }: Pick<Resident, 'remaining'>, seconds: number) => (
  Math.min(1, Math.max(0, 1 - remaining / seconds)));
/** Quanto a porta está aberta em cada ponto da visita. A pose `fetch` segue a mesma curva. */
export const doorOpening = (visit: number) => smooth(visit, 0.1, 0.32) * (1 - smooth(visit, 0.74, 0.94));

export const fridgesOf = (layout: Layout): FridgeDoor[] => layout.rooms.flatMap((room) => (
  layout.workSpots(room).filter(({ kind }) => kind === 'fridge').map(({ x }) => ({
    room, x: room.left + room.width / 2 + x - KITCHEN_POSTS.fridge.x + fridge.x - fridge.halfWidth, floor: room.floor, angle: 0,
  }))));

/** Abre e fecha as geladeiras. Devolve se alguma se mexeu. */
export function swingFridges(fridges: FridgeDoor[], residents: readonly Visitor[], delta: number, seconds: number): boolean {
  let moving = false;
  for (const door of fridges) {
    const visitor = residents.find(({ spot, state, targetFloor, targetX }) => spot === 'fridge' && state === 'doing'
      && targetFloor === door.floor && Math.abs(targetX - KITCHEN_POSTS.fridge.x + fridge.x - fridge.halfWidth - door.x) < 1);
    const goal = visitor ? WIDEST * doorOpening(fridgeVisit(visitor, seconds)) : 0;
    if (goal === door.angle) continue;
    moving = true;
    door.angle += (goal - door.angle) * (1 - Math.exp(-delta / FOLLOW));
    if (Math.abs(goal - door.angle) < 0.004) door.angle = goal;
  }
  return moving;
}

/** Um ponto da porta no mapa: `along`, da dobradiça para a direita; `out`, para fora da caixa. */
export function doorPoint({ x, angle }: Pick<FridgeDoor, 'x' | 'angle'>, along: number, out: number): { x: number; depth: number } {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return { x: x + along * cos - out * sin, depth: FRIDGE_DOOR.depth - along * sin - out * cos };
}

/** Quanto dura pôr a frigideira na chapa, ou guardá-la. */
export const PAN_SECONDS = 1.7;
/** Quem cozinha fica aqui, em cada sanduicheira. A frigideira guardada é desenhada a partir deste ponto. */
export interface Stove { room: Room; x: number; floor: number }
export const stovesOf = (layout: Layout): Stove[] => layout.rooms.flatMap((room) => (
  layout.workSpots(room).filter(({ kind }) => kind === 'stove').map(({ x }) => ({ room, x: room.left + room.width / 2 + x, floor: room.floor }))));
/** É este Red que usa esta sanduicheira agora. */
export const cooksAt = ({ x, floor }: Stove, { spot, state, targetX, targetFloor }: Pick<Resident, 'spot' | 'state' | 'targetX' | 'targetFloor'>) => (
  spot === 'stove' && state === 'doing' && targetFloor === floor && Math.abs(targetX - x) < 1);

/** Ferro escuro. */
export const PAN_COLOR = '#34363c';
/** Crua e depois de pronta: mais escura e tostada. */
const FOOD_COLORS: Record<Food, [raw: string, cooked: string]> = {
  sausage: ['#ef9a8c', '#b5523c'], cheese: ['#f9dc7c', '#dc922c'], tomato: ['#e5382c', '#a92a1c'],
  carrot: ['#f58f2e', '#c4621c'], broccoli: ['#58a844', '#2f6b28'],
};
export const foodColor = (food: Food, cooked: boolean): string => FOOD_COLORS[food][cooked ? 1 : 0];
