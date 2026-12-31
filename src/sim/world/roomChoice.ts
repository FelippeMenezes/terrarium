// Em que sala o Red vai fazer o que quer. O QUE ele quer é decidido em chooseActivity.ts; aqui, só ONDE.

import { FLOOR_COST, type Room } from '../aquarium/layout.ts';
import type { Activity, Resident } from '../types.ts';
import { chooseActivity } from './chooseActivity.ts';
import { vacancies } from './occupancy.ts';
import { NEARBY_ROOMS, WORK_CHANCE } from './settings.ts';
import { middleOf, pick, type WorldState } from './WorldState.ts';

/** Distância aproximada até uma sala. Trocar de andar pesa mais do que andar de lado. */
export const distanceTo = (room: Room, { x, floor }: Resident): number =>
  Math.abs(middleOf(room) - x) + Math.abs(room.floor - floor) * FLOOR_COST;

/** Quantos OUTROS Reds há em cada atividade. */
function crowdAround({ residents }: WorldState, resident: Resident): Record<Activity, number> {
  const crowd: Record<Activity, number> = {
    eat: 0, sleep: 0, party: 0, idle: 0, generate: 0, glass: 0, water: 0, cook: 0, drink: 0, toilet: 0,
  };
  for (const other of residents) if (other !== resident) crowd[other.activity]++;
  return crowd;
}

/** O Red decide o que fazer e escolhe a sala. Se não houver lugar, `resident.activity` passa a ser a da sala escolhida. */
export function chooseRoom(world: WorldState, resident: Resident): Room {
  const before = resident.activity;
  resident.activity = chooseActivity(resident, { crowd: crowdAround(world, resident), random: world.random });
  // Quem acabou de cozinhar não come em seguida, e quem acabou de comer faz outra coisa (regras do dono): os dois ficam
  // como quem não achou lugar.
  const refused = resident.activity === 'eat' && (before === 'cook' || before === 'eat');
  return pickRoom(world, resident, refused);
}

/** Sorteia uma sala para a atividade que o Red já escolheu. */
function pickRoom(world: WorldState, resident: Resident, refused: boolean): Room {
  const { layout } = world;
  const { x, floor, activity } = resident;
  const reachable = layout.rooms
    .filter((room) => layout.reachable({ x, floor }, { x: room.left, floor: room.floor }))
    .sort((a, b) => distanceTo(a, resident) - distanceTo(b, resident));
  const hasSpace = vacancies(world);
  const withSpace = (...activities: Activity[]) => reachable.filter((room) => activities.some((one) => hasSpace(room, one)));

  // Sem lugar para o que queria, trabalha onde houver vaga ou fica à toa em uma sala vazia, de vidro ou não. Se não houver
  // nada disso, vai a qualquer sala.
  const wanted = refused ? [] : withSpace(activity);
  const jobs = wanted.length ? [] : withSpace('generate', 'water', 'cook');
  const works = jobs.length > 0 && world.random() < WORK_CHANCE;
  const offered = [wanted, works ? jobs : [], withSpace('idle', 'glass'), reachable].find((rooms) => rooms.length)!;

  // Vai a outra sala, se houver: senão, quem acabou de acordar poderia se deitar ali mesmo de novo.
  const here = layout.roomAt(x, floor);
  const elsewhere = offered.filter((room) => room !== here);
  const room = pick(world, (elsewhere.length ? elsewhere : offered).slice(0, NEARBY_ROOMS));
  if (!wanted.length) resident.activity = room.activity;
  return room;
}
