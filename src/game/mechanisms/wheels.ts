import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { GEARS, WHEEL, wheelsOf } from '../../sim/furniture/index.ts';
import { smooth } from '../../sim/math.ts';
import type { Resident } from '../../sim/types.ts';
import { wheelSpeed } from '../../sim/world/pace.ts';

// As rodas de hamster da sala de gerar energia e as engrenagens no meio delas. É só visual: quem corre, e por quanto
// tempo, é com a simulação.

/** Quanto a roda gira por segundo, em radianos, para acompanhar os pés de quem corre. */
const spinOf = (runner: Pick<Resident, 'energy' | 'look'>) => wheelSpeed(runner) / WHEEL.radius;
/** Em quantos milissegundos ela pega velocidade e, vazia, a perde. */
const PUSHED = 220;
const LOOSE = 1300;
/** Abaixo disto, em radianos por segundo, parou. */
const STOPPED = 0.03;

/** Uma roda de hamster e o giro dela. */
export interface Wheel {
  room: Room;
  /** Meio dela no mapa. */
  x: number;
  floor: number;
  /** Quanto já girou, em radianos. Positivo: no sentido contrário ao do relógio. */
  angle: number;
  speed: number;
}

type Runner = Pick<Resident, 'id' | 'spot' | 'state' | 'targetX' | 'targetFloor' | 'energy' | 'look'>;

/** Está correndo dentro de uma roda (ou andando, se for grávida), e não a caminho dela. */
export const isRunningInWheel = ({ spot, state }: Pick<Runner, 'spot' | 'state'>) => spot === 'wheel' && state === 'doing';
/** Para que lado corre na roda: 1 = direita, -1 = esquerda. Sempre o mesmo para cada Red. */
export const wheelSide = ({ id }: Pick<Runner, 'id'>): 1 | -1 => (id % 2 ? 1 : -1);

/** Altura de quem entra na roda, conforme a profundidade: sobe o degrau ao passar pelo aro da frente. */
export const wheelStep = (depth: number) => WHEEL.step * smooth(depth, WHEEL.front - 16, WHEEL.front + 4);

/** Uma para cada roda de cada sala de gerar energia, todas paradas. */
export const wheelsIn = (layout: Layout): Wheel[] =>
  layout.rooms
    .filter(({ activity }) => activity === 'generate')
    .flatMap((room) =>
      wheelsOf(room.modules).map((x) => ({
        room,
        x: room.left + room.width / 2 + x,
        floor: room.floor,
        angle: 0,
        speed: 0,
      })),
    );

/** Gira as rodas em que alguém corre e freia aos poucos as que ficaram vazias. Devolve se alguma se mexeu. */
export function spinWheels(wheels: readonly Wheel[], operators: readonly Runner[], delta: number): boolean {
  let moving = false;
  for (const wheel of wheels) {
    const runner = operators.find((resident) => isRunningInWheel(resident)
      && resident.targetFloor === wheel.floor && Math.abs(resident.targetX - wheel.x) < 1);
    if (!runner && wheel.speed === 0) continue;
    moving = true;
    // Os pés empurram o chão da roda para trás.
    const goal = runner ? -wheelSide(runner) * spinOf(runner) : 0;
    wheel.speed += (goal - wheel.speed) * (1 - Math.exp(-delta / (runner ? PUSHED : LOOSE)));
    if (!runner && Math.abs(wheel.speed) < STOPPED) wheel.speed = 0;
    wheel.angle = (wheel.angle + (wheel.speed * delta) / 1000) % (Math.PI * 2);
  }
  return moving;
}

/**
 * Giro do pinhão. A engrenagem creme é presa à roda e gira com ela (`angle`); o pinhão, encaixado nela, gira ao
 * contrário e mais rápido. A razão entre os dentes é inteira: senão ele daria um salto quando `angle` recomeça.
 */
export const pinionAngle = ({ angle }: Pick<Wheel, 'angle'>) => (-angle * GEARS.gear.teeth) / GEARS.pinion.teeth;

/** Contorno de uma engrenagem: ângulo e raio de cada canto, 4 por dente. No ângulo 0 há um dente. */
export function gearOutline({ radius, teeth }: { radius: number; teeth: number }): [angle: number, radius: number][] {
  const step = (Math.PI * 2) / teeth;
  const size = (2 * radius) / teeth;
  return Array.from({ length: teeth }, (_, i) => i * step).flatMap((at): [number, number][] => [
    [at - step * 0.27, radius - size * 1.1], [at - step * 0.13, radius + size * 0.9],
    [at + step * 0.13, radius + size * 0.9], [at + step * 0.27, radius - size * 1.1],
  ]);
}

/** Cores das engrenagens, iguais nos dois modos: latão, plástico creme e o eixo de aço. */
export const GEAR_COLORS = { pinion: '#d29a3c', gear: '#ece4b4', hole: '#8d8765', shaft: '#8b9297' };
/** Furos da engrenagem creme: deixam ver que ela gira. */
export const GEAR_HOLES = { count: 6, at: GEARS.gear.radius * 0.58, radius: GEARS.gear.radius * 0.17 };
/** Raio do eixo de metal, que se vê no meio de cada engrenagem. */
export const SHAFT_RADIUS = { gear: 3.2, pinion: 1.2 };

/** Profundidade, no mapa, dos dois aros. */
export const WHEEL_SIDES = { front: WHEEL.front, back: WHEEL.front + WHEEL.width };
