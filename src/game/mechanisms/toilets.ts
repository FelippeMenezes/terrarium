import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { TOILET, toiletSpotsOf } from '../../sim/furniture/index.ts';
import { VISIT } from '../../sim/residents/toiletVisit.ts';
import type { Resident } from '../../sim/types.ts';
import { WORK_YAW } from '../residents/poses/index.ts';
import { DOOR_HALF_ANGLE, DOOR_TRAVEL, doorRadius, doorSlide } from './toiletDoor.ts';

// O banheiro da sala de água: o que se mexe nele e quem está dentro. É só visual: quem vai, e por quanto tempo, é com a
// simulação. A garrafa e o cano são gravados na arte (rooms.glsl).

/** Um banheiro e o estado da porta e do chuveiro. */
export interface Toilet {
  room: Room;
  /** Meio da garrafa no mapa. */
  x: number;
  floor: number;
  /** Quanto a porta está aberta, de 0 a 1. */
  open: number;
  /** Há quantos segundos a água do banho corre. null: fechada. */
  shower: number | null;
}
type Visitor = Pick<Resident, 'spot' | 'state' | 'elapsed' | 'targetX' | 'targetFloor'>;

/** Milissegundos que a porta leva para fechar sozinha, depois de alguém sair. */
const CLOSING = 800;

/** Todos os banheiros do aquário. */
export const toiletsOf = (layout: Layout): Toilet[] =>
  layout.rooms.flatMap((room) =>
    toiletSpotsOf(room.activity, room.modules).map(({ x }) => ({
      room,
      x: room.left + room.width / 2 + x,
      floor: room.floor,
      open: 0,
      shower: null,
    })),
  );

/** Está no banheiro ou abrindo a porta dele, e não a caminho. */
export const isVisiting = ({ spot, state }: Pick<Visitor, 'spot' | 'state'>) => spot === 'toilet' && state === 'doing';
/** Já passou da porta, ou está passando: dali em diante, a garrafa esconde o que não se vê pelo vão. */
export const isInToilet = (resident: Pick<Visitor, 'spot' | 'state'>, depth: number) =>
  isVisiting(resident) && depth > TOILET.front + 3;

/** Abre e fecha as portas e a água do banho. Devolve se algo se mexeu. */
export function slideToilets(toilets: readonly Toilet[], residents: readonly Visitor[], delta: number): boolean {
  let moving = false;
  for (const toilet of toilets) {
    const visitor = residents.find((resident) => isVisiting(resident)
      && resident.targetFloor === toilet.floor && Math.abs(resident.targetX - toilet.x) < 1);
    const before = toilet.open;
    const goal = visitor ? doorSlide(visitor.elapsed) : 0;
    // Quem chega com ela ainda se fechando a pega no meio do caminho
    toilet.open = goal > before && visitor ? Math.min(goal, before + delta / 250) : Math.max(goal, before - delta / CLOSING);
    const wet = !!visitor && visitor.elapsed > VISIT.shower.from && visitor.elapsed < VISIT.shower.to;
    moving ||= toilet.open !== before || wet || toilet.shower !== null;
    // Conta aqui, e não pelo relógio da visita: ele anda em passos de 0,1 s, e a água cairia aos trancos
    toilet.shower = wet ? (toilet.shower ?? 0) + delta / 1000 : null;
  }
  return moving;
}

/** Para onde se vira quem está no banheiro: positivo = direita. Diante da porta, para ela; dentro, de lado; e sai de frente. */
export function toiletYaw(elapsed: number): number {
  if (elapsed < VISIT.enter.to) return Math.PI;
  if (elapsed < VISIT.rise.to) return -WORK_YAW.seated;
  return elapsed < VISIT.bathe.to ? -WORK_YAW.bathe : 0;
}

/** Trecho em volta do meio da garrafa em que a parede ou a porta esconde quem está dentro. O vão se abre pela direita. */
export function hiddenStrip(open: number): { from: number; to: number } {
  const edge = DOOR_HALF_ANGLE - open * DOOR_TRAVEL;
  return {
    from: -TOILET.radius,
    to:
      open > 0 ? Math.max(-TOILET.door.half, Math.sin(Math.max(-Math.PI / 2, edge)) * doorRadius(open)) : TOILET.radius,
  };
}

/** O puxador, uma cabeça de alfinete. A pintura da porta é uma imagem: ver TOILET_DOOR. */
export const TOILET_COLORS = { knob: '#f2f3ee', knobDark: '#a9adb0' };

/** Fios de água do banho: caem do alto da garrafa até o chão, na frente da sombra. `length` e `wide`: tamanho de cada um. */
export const SHOWER = { drops: 22, top: 96, length: 9, wide: 0.9, fall: 0.42, color: '#dff4ff' };
const fraction = (n: number) => n - Math.floor(n);
/** Um número de 0 a 1 para cada fio, sempre o mesmo. Somas simples formariam uma diagonal de gotas. */
const scattered = (drop: number, salt: number) => fraction(Math.sin(drop * 12.9898 + salt) * 43758.5453);
/**
 * Onde está um dos fios: ângulo em volta da garrafa e altura da ponta de baixo. null: ainda não caiu. Os lugares saem do
 * número dele, sem sorteio: os dois modos desenham o mesmo, e nada é criado a cada quadro.
 */
export const dropAngle = (drop: number) => (((drop + scattered(drop, 1)) / SHOWER.drops) - 0.5) * 1.6;
export function dropHeight(drop: number, seconds: number): number | null {
  const t = seconds / SHOWER.fall - (((drop * 9) % SHOWER.drops) + scattered(drop, 7)) / SHOWER.drops;
  return t < 0 ? null : (SHOWER.top - SHOWER.length) * (1 - fraction(t));
}
