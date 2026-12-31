import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { drinkSpotsOf, FOUNTAIN, FOUNTAIN_POST } from '../../sim/furniture/index.ts';
import type { Resident } from '../../sim/types.ts';
import { DRINK_SECONDS } from '../../sim/world/settings.ts';
import { DRINK_JET } from '../residents/characters.ts';

// O jato do bebedouro. É só visual, como as rodas: quem bebe, e por quanto tempo, é com a simulação. A bacia, o bico e o
// botão são gravados na arte (rooms.glsl).

/** Um bebedouro e o estado do jato dele. */
export interface Fountain {
  room: Room;
  /** Meio da bacia no mapa. */
  x: number;
  floor: number;
  /** Alguém aperta o botão: há água. */
  flowing: boolean;
}

type Drinker = Pick<Resident, 'spot' | 'state' | 'targetX' | 'targetFloor' | 'remaining'>;

/** Está bebendo, e não a caminho do bebedouro. */
export const isDrinking = ({ spot, state }: Pick<Drinker, 'spot' | 'state'>) => spot === 'fountain' && state === 'doing';

/** Todos os bebedouros do aquário. */
export const fountainsOf = (layout: Layout): Fountain[] => layout.rooms.flatMap((room) => (
  drinkSpotsOf(room.activity, room.modules).map(({ x }) => ({
    room, x: room.left + room.width / 2 + x - FOUNTAIN_POST.x, floor: room.floor, flowing: false,
  }))));

/** Liga e desliga os jatos. Devolve se algum está aberto ou acabou de fechar. */
export function runFountains(fountains: readonly Fountain[], residents: readonly Drinker[]): boolean {
  let moving = false;
  for (const fountain of fountains) {
    const before = fountain.flowing;
    fountain.flowing = residents.some((resident) => {
      if (!isDrinking(resident) || resident.targetFloor !== fountain.floor) return false;
      const t = 1 - resident.remaining / DRINK_SECONDS;
      return Math.abs(resident.targetX - FOUNTAIN_POST.x - fountain.x) < 1 && t > DRINK_JET.from && t < DRINK_JET.to;
    });
    moving ||= before || fountain.flowing;
  }
  return moving;
}

/** Água limpa, com um risco claro no meio. */
export const JET_COLORS = { water: '#8fd0ea', light: '#e4f7ff' };
/** Grossura do fio de água. */
export const JET_RADIUS = 1.1;
/** O arco da água: x a partir do meio da bacia e altura a partir do chão. Sai do bico, passa pela boca e cai na bacia. */
export const JET_PATH: [x: number, height: number][] = Array.from({ length: 11 }, (_, i) => {
  const { nozzle, land, apex, height, tall } = FOUNTAIN;
  const [start, end] = [height + tall + nozzle.up, height + tall - 3];
  const t = i / 10;
  // Uma parábola que sai de `start`, chega a `end` e sobe até perto de `apex` no meio
  const rise = 4 * (apex - (start + end) / 2) * t * (1 - t);
  return [nozzle.x + (land - nozzle.x) * t, start + (end - start) * t + rise];
});
