// Apoio dos testes desta pasta: um Red qualquer e um aquário movimentado. Não vai para o jogo.

import { Layout } from '../aquarium/layout.ts';
import { randomPlan } from '../aquarium/randomPlan.ts';
import { createRandom } from '../random.ts';
import type { Activity, NewResident } from '../types.ts';
import { World } from './World.ts';

export const someone: NewResident = {
  name: 'Teste',
  attributes: { vigor: 2, agility: 1, charm: 1, observation: 1, reasoning: 1, stamina: 1, luck: 1 },
  look: {
    gender: 'female', build: 'slim', skin: '#ffffff', hair: '#000000', hairStyle: 'short',
    outfit: {
      top: { item: 'tee-basic', color: '#f00' }, bottom: { item: 'pants', color: '#00f' },
      shoes: { item: 'flats', color: '#000' },
    },
  },
};

/** Um aquário só de quartos, com móveis para contornar. */
export const crowded = (seed: number) => new World(seed, new Layout(
  randomPlan(createRandom(seed)).map((piece) => (piece.kind === 'elevator' ? piece : { ...piece, kind: 'bedroom', locked: false })),
));

/** Avança o tempo em tantos passos de 0,1 s. */
export function run(world: World, steps: number) {
  for (let i = 0; i < steps; i++) world.step();
}

/** Faz o papel do jogador: de tempos em tempos, manda alguém que está parado, à toa, trabalhar em uma destas salas. */
export function sendToWork(world: World, step: number, ...activities: Activity[]) {
  if (step % 40) return;
  const turn = step / 40;
  const rooms = world.layout.rooms.filter(({ activity }) => activities.includes(activity));
  const room = rooms[turn % rooms.length];
  if (!room) return;
  const middle = room.left + room.width / 2;
  const free = world.residents.filter(
    ({ id, activity, state }) => activity === 'idle' && state === 'doing' && world.openRoomAt(id, middle, room.floor),
  );
  const resident = free[turn % free.length];
  if (resident) world.send(resident.id, middle, room.floor);
}
