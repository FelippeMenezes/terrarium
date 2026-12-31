import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { BACK_WALL } from '../../sim/aquarium/map.ts';
import { MATCHBOX, STORAGE, STORAGE_POSTS, type StorageTask } from '../../sim/furniture/index.ts';
import { smooth } from '../../sim/math.ts';
import type { Resident } from '../../sim/types.ts';

// O que se mexe no depósito, em cada módulo: uma gaveta de caixa de fósforo, a tampa de uma lata de sardinha e uma tampinha do
// porta-comprimidos. Aqui ficam só as contas. A pose de quem as abre e os dois modos de desenho leem o mesmo, senão a mão se
// soltaria do móvel. Os outros móveis abertos são só enfeite, gravados na arte da sala.
//
// Todo `x` é a partir do meio do módulo; `y`, do piso; e `depth`, do vidro.

const { drawers, tins, pills } = STORAGE;

/** A gaveta que se abre. `front`: a frente dela, fechada; `out`: quanto sai; `knob`: o puxador, uma cabeça de percevejo. */
export const DRAWER = {
  x: drawers.x - drawers.halfWidth + (drawers.used.column + 0.5) * MATCHBOX.width,
  halfWidth: MATCHBOX.width / 2 - 2,
  low: drawers.used.row * MATCHBOX.height + 1.5,
  high: (drawers.used.row + 1) * MATCHBOX.height - 2.1,
  front: BACK_WALL - drawers.deep,
  out: 30,
  knob: { radius: 2.7, long: 2.6 },
};
/** A tampa da lata, que gira pela direita. `depth`: a dobradiça; `thick`: a grossura; `round`: o raio das quinas. */
export const LID = {
  x: tins.x + tins.gap / 2 + tins.halfWidth * 2,
  width: tins.halfWidth * 2,
  height: tins.height,
  depth: BACK_WALL - tins.deep + tins.lid,
  thick: tins.lid,
  round: 14,
  widest: 1,
  /** Onde a mão pega: a partir da dobradiça, e a altura. */
  grip: { along: tins.halfWidth * 2 - 1.5, height: 50 },
};
const DAY = (pills.halfWidth * 2) / 7;
/** A tampinha, que gira para cima. `y` e `depth`: a dobradiça; `long`: dela até a ponta. */
export const FLAP = {
  x: pills.x - pills.halfWidth + (pills.used.column + 0.5) * DAY,
  halfWidth: DAY / 2 - 1.4,
  y: (pills.used.row + 1) * pills.strip - 3,
  depth: BACK_WALL - pills.deep,
  long: 23,
  thick: 1.6,
  widest: 1.25,
};

/** A pintura das três, tirada da própria arte da sala (bake-rooms.mjs), e o pedaço de cada uma: esquerda, alto, largura e altura. */
export const STORAGE_PRINTS = {
  name: 'storage-doors', size: 512,
  tin: [0, 0, 0.625, 1], drawer: [0.66, 0, 0.32, 0.14], pills: [0.66, 0.2, 0.32, 0.47],
} as const;
/** As cores do que a pintura não cobre: o papelão da gaveta, o latão, o metal da lata e o plástico da tampinha. */
export const STORAGE_COLORS = {
  card: '#c9ab7c', cardDark: '#8d744f', knob: '#d6ab4c', knobLight: '#f6dc92', metal: '#a6a9aa', metalDark: '#7d8183', flap: '#d9742a',
};

/** Um ponto do espaço, dentro do módulo. */
export interface Spot3 { x: number; y: number; depth: number }

/** Quanto está aberto, de 0 a 1, em cada ponto da visita: abre, espera enquanto o Red olha dentro e fecha. */
export const searchOpening = (visit: number) => smooth(visit, 0.14, 0.38) * (1 - smooth(visit, 0.66, 0.9));

/** Ponto da visita a um móvel, de 0 a 1. `seconds`: quanto ela dura (SEARCH_SECONDS). */
export const searchVisit = ({ remaining }: Pick<Resident, 'remaining'>, seconds: number) =>
  Math.min(1, Math.max(0, 1 - remaining / seconds));

/** Um ponto da tampa: `along`, da dobradiça até a ponta; `out`, para fora da lata. */
export function lidPoint(open: number, along: number, out: number): { x: number; depth: number } {
  const [cos, sin] = [Math.cos(open * LID.widest), Math.sin(open * LID.widest)];
  return { x: LID.x - along * cos + out * sin, depth: LID.depth - along * sin - out * cos };
}
/** Um ponto da tampinha: `along`, da dobradiça até a ponta; `out`, para fora. */
export function flapPoint(open: number, along: number, out: number): { y: number; depth: number } {
  const [cos, sin] = [Math.cos(open * FLAP.widest), Math.sin(open * FLAP.widest)];
  return { y: FLAP.y - along * cos + out * sin, depth: FLAP.depth - along * sin - out * cos };
}
/** Onde a mão segura cada um, com ele aberto este tanto. */
export function gripPoint(task: Exclude<StorageTask, 'desk'>, open: number): Spot3 {
  if (task === 'drawer')
    return { x: DRAWER.x, y: (DRAWER.low + DRAWER.high) / 2, depth: DRAWER.front - open * DRAWER.out - DRAWER.knob.long };
  if (task === 'tin') return { ...lidPoint(open, LID.grip.along, LID.thick / 2), y: LID.grip.height };
  return { x: FLAP.x, ...flapPoint(open, FLAP.long - 1, FLAP.thick) };
}

/** Os móveis de um módulo e quanto cada um está aberto, de 0 a 1. */
export interface StorageUnit { room: Room; x: number; floor: number; open: Record<Exclude<StorageTask, 'desk'>, number> }
type Visitor = Pick<Resident, 'spot' | 'state' | 'targetX' | 'targetFloor' | 'remaining'>;

/** Em quantos milissegundos o móvel acompanha a mão. */
const FOLLOW = 60;
const TASKS = ['drawer', 'tin', 'pills'] as const;

/** Os móveis de todos os depósitos. */
export const storageUnitsOf = (layout: Layout): StorageUnit[] => layout.rooms
  .filter(({ activity }) => activity === 'storage')
  .flatMap((room) => layout.modulesOf(room).map((x) => ({ room, x, floor: room.floor, open: { drawer: 0, tin: 0, pills: 0 } })));

/** Abre e fecha. `seconds`: quanto dura cada visita (SEARCH_SECONDS). Devolve se algum se mexeu. */
export function moveStorage(units: readonly StorageUnit[], residents: readonly Visitor[], delta: number, seconds: number): boolean {
  let moving = false;
  const ease = 1 - Math.exp(-delta / FOLLOW);
  for (const { x, floor, open } of units) {
    for (const task of TASKS) {
      const visitor = residents.find(({ spot, state, targetX, targetFloor }) => spot === task && state === 'doing'
        && targetFloor === floor && Math.abs(targetX - x - STORAGE_POSTS[task].x) < 1);
      // Quem é chamado no meio larga o móvel aberto: ele se fecha sozinho
      const goal = visitor ? searchOpening(searchVisit(visitor, seconds)) : 0;
      if (goal === open[task]) continue;
      moving = true;
      open[task] += (goal - open[task]) * ease;
      if (Math.abs(goal - open[task]) < 0.003) open[task] = goal;
    }
  }
  return moving;
}
