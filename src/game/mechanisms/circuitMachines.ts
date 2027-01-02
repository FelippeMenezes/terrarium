import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { CIRCUIT, CIRCUIT_POSTS, type CircuitTask, TIRE_STAND } from '../../sim/furniture/index.ts';
import { approach, lerp, smooth } from '../../sim/math.ts';
import type { Resident } from '../../sim/types.ts';
import { LANDED, tireSide, type Tires } from '../../sim/world/tires.ts';
import { curve, loop, TAU } from '../residents/poses/curves.ts';

// O que se mexe na sala de circuito: a corda e o pneu. Aqui ficam só as contas. As poses do Red (poses/circuitWork.ts) e os dois modos de desenho leem
// as mesmas curvas: é o que mantém as mãos na corda e no pneu.
//
// `t`: ponto da série, de 0 a 1.

const { tire, rope, anchor } = CIRCUIT;

// ---- O pneu ----

/** Quando ele o segura, quando o pneu fica em pé e quando o solta. */
export const FLIP = { grab: 0.1, upright: 0.44, release: 0.475 };
/** A subida: ergue de uma vez até a cintura, trava, entra embaixo dele e empurra. */
const LIFT: readonly (readonly [number, number])[] = [[FLIP.grab, 0], [0.22, 0.17], [0.27, 0.19], [FLIP.upright, 0.5]];
/** Quando bate no chão pela primeira vez, e quanto quica. */
const [HIT, BOUNCE] = [0.53, 0.035];

/** Quanto o pneu já tombou: 0 = deitado onde estava; 0,5 = em pé; 1 = deitado do outro lado. */
export function tireAt(t: number): number {
  if (t <= FLIP.upright) return curve(LIFT, t);
  // Cai cada vez mais depressa, como tudo que tomba
  if (t < HIT) return 0.5 + 0.5 * ((t - FLIP.upright) / (HIT - FLIP.upright)) ** 2;
  const hop = (t - HIT) / (LANDED - HIT);
  return hop < 1 ? 1 - BOUNCE * 4 * hop * (1 - hop) : 1;
}

/** O pneu visto de lado: o meio dele, a partir do meio do trecho, e quanto girou (em radianos, no sentido do relógio). */
export function tirePlace(part: number): { x: number; y: number; angle: number } {
  const { radius, wide } = tire;
  const angle = part * Math.PI;
  // Até ficar em pé, gira em volta da beirada da direita; depois, em volta da outra
  const over = part > 0.5;
  const [x, y] = over ? [-wide / 2, radius] : [-radius, wide / 2];
  const turned = over ? angle - Math.PI / 2 : angle;
  const [cos, sin] = [Math.cos(turned), Math.sin(turned)];
  return { x: (over ? wide / 2 : -wide / 2) + x * cos + y * sin, y: -x * sin + y * cos, angle };
}
/** Um ponto da face de baixo do pneu, que é a que o Red empurra: a distância até os pés do posto e a altura. `along`: 1 = a beirada que ele ergue; 0 = a outra. */
export function tireFace(part: number, along: number): { ahead: number; y: number } {
  const angle = Math.min(part, 0.5) * Math.PI;
  const far = tire.radius * 2;
  const pivot = { ahead: tire.gap + far - along * far * Math.cos(angle), y: along * far * Math.sin(angle) };
  if (part <= 0.5) return pivot;
  // Depois de em pé, a face se afasta dele, girando em volta da outra beirada
  const rest = (part - 0.5) * Math.PI;
  const high = along * far;
  return { ahead: tire.gap + far + tire.wide - tire.wide * Math.cos(rest) + high * Math.sin(rest), y: tire.wide * Math.sin(rest) + high * Math.cos(rest) };
}

/** Até onde ele avança, empurrando: fica quase onde o pneu estava. */
const ADVANCE = 47.5;
const STRIDE: readonly (readonly [number, number])[] = [[0.13, 0], [0.22, 7], [0.27, 8], [0.455, ADVANCE], [0.64, ADVANCE], [0.88, 0]];
/** Quanto ele já andou para a frente, a partir do posto. Depois de soltar o pneu, volta de costas ao lugar. */
export const strideAt = (t: number): number => curve(STRIDE, t);

type Thrower = Pick<Resident, 'spot' | 'targetX' | 'moduleAt'>;
/** Para que lado ele joga: 1 = direita. */
export const throwWay = ({ targetX, moduleAt }: Thrower): 1 | -1 => (targetX < moduleAt + tire.x ? 1 : -1);

// ---- A corda ----

/** Ondas em uma série, por mão. As duas se alternam: uma sobe enquanto a outra desce. */
export const WAVES = 9;
/** Onde as mãos ficam, a partir do posto e na direção da corda, e a altura do meio do movimento: em unidades da sala. */
export const HANDS = { apart: 8.5, ahead: 15.5, y: 36.5, swing: 12 };
/** De que lado do Red fica cada ponta: 1 = o esquerdo dele. */
export const SIDES = [1, -1] as const;
/** Altura da mão deste lado. `cycle`: quantas ondas já foram. */
export const handHeight = (cycle: number, side: number): number => HANDS.y + side * HANDS.swing * Math.sin(cycle * TAU);

/** Para onde a corda vai, a partir do posto: um passo à frente, no mapa da sala. */
const way = (() => {
  const [dx, deep] = [anchor.x - CIRCUIT_POSTS.ropes.x, anchor.depth - CIRCUIT_POSTS.ropes.depth];
  const long = Math.hypot(dx, deep);
  return { x: dx / long, depth: deep / long, long };
})();
/** Quantas ondas cabem na corda, e quantos pedaços retos a desenham. */
const RIPPLES = 2.1;
export const PIECES = 14;
/** Largada no chão, a corda faz umas curvas. */
const SNAKE = 7;

/**
 * Um ponto da corda, a partir do meio do módulo. `along`: 0 = na mão; 1 = no pitão. `held`: 0 = largada no chão; 1 = nas mãos. A onda nasce na mão e corre até
 * o pitão, cada vez menor.
 */
export function ropeAt(along: number, side: number, cycle: number, held: number): { x: number; y: number; depth: number } {
  const left = 1 - along;
  // Da mão até o chão, a corda pende; no fim, sobe um pouco até a argola
  const hanging = (HANDS.y - rope.radius) * left ** 2.6 + (anchor.y - rope.radius) * smooth(along, 0.9, 1);
  const ripple = side * HANDS.swing * left ** 0.75 * Math.sin((cycle - along * RIPPLES) * TAU);
  const resting = (anchor.y - rope.radius) * smooth(along, 0.9, 1);
  const y = rope.radius + Math.max(0, lerp(resting, hanging + ripple, held));
  const from = HANDS.ahead;
  const ahead = lerp(from, way.long, along);
  const aside = side * (HANDS.apart * left ** 0.8 + 1.2 * along) + (1 - held) * SNAKE * Math.sin(along * TAU * 1.5 + side) * Math.sin(along * Math.PI);
  const { ropes } = CIRCUIT_POSTS;
  // O lado esquerdo de quem olha para o pitão é o do fundo
  return { x: ropes.x + way.x * ahead - way.depth * aside, y, depth: ropes.depth + way.depth * ahead + way.x * aside };
}

// ---- Os dois, em cada sala ----

/**
 * Os aparelhos de uma sala. `tire`: 0 = deitado à esquerda; 1 = à direita. `held`: quanto a corda está nas mãos de alguém; `cycle`: quantas ondas ela já fez.
 * `series`: em que ponto da série está quem usa cada um, ou null; `way`: para que lado vai o pneu.
 */
export interface CircuitUnit {
  room: Room; x: number; floor: number; tire: number; held: number; cycle: number; way: 1 | -1; series: Record<CircuitTask, number | null>;
}
type Visitor = Thrower & Pick<Resident, 'state' | 'targetFloor' | 'elapsed'>;
/** Por segundo: a corda que cai ou é erguida, e o pneu largado no meio. */
const [CATCH, FALL] = [4, 1.1];

export const circuitUnitsOf = (layout: Layout): CircuitUnit[] => layout.rooms
  .filter(({ activity }) => activity === 'circuit')
  .flatMap((room) => layout.modulesOf(room).map((x): CircuitUnit => (
    { room, x, floor: room.floor, tire: 0, held: 0, cycle: 0, way: 1, series: { ropes: null, flip: null } })));

/** Move os dois. `tires`: de que lado a simulação diz que está cada pneu. O resto é como em moveGym. */
export function moveCircuit(
  units: readonly CircuitUnit[], residents: readonly Visitor[], tires: Tires, delta: number, turn: number, late = 0,
): boolean {
  let moving = false;
  const seconds = delta / 1000;
  for (const unit of units) {
    const at = (task: CircuitTask) => residents.find(({ spot, state, targetX, targetFloor }) => spot === task && state === 'doing'
      && targetFloor === unit.floor && Math.abs(targetX - unit.x - CIRCUIT_POSTS[task].x) < (task === 'flip' ? TIRE_STAND + 1 : 1));
    const partOf = (visitor: Visitor | undefined) => (visitor ? Math.max(0, visitor.elapsed - late) / turn : null);
    const [puller, thrower] = [at('ropes'), at('flip')];
    const before = { ...unit };
    unit.series.ropes = partOf(puller);
    // Quem acaba antes do parceiro espera, parado: o pneu já está do outro lado
    unit.series.flip = thrower ? Math.min(1, partOf(thrower)!) : null;
    if (unit.series.ropes !== null) unit.cycle = loop(unit.series.ropes * WAVES);
    unit.held = approach(unit.held, puller ? 1 : 0, CATCH * seconds);
    if (thrower) {
      unit.way = throwWay(thrower);
      const thrown = tireAt(unit.series.flip!);
      unit.tire = unit.way === 1 ? thrown : 1 - thrown;
    } else {
      unit.tire = approach(unit.tire, tireSide(tires, unit.floor, unit.x) === 1 ? 1 : 0, FALL * seconds);
    }
    moving ||= unit.tire !== before.tire || unit.held !== before.held || unit.cycle !== before.cycle;
  }
  return moving;
}

