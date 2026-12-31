// Os números da simulação: velocidades, durações e chances. Ajustar o ritmo do jogo é mexer aqui, sem tocar nas regras.

import type { Activity, Needs } from '../types.ts';

/** Quantos Reds cabem no aquário. */
export const MAX_RESIDENTS = 400;
/** A simulação anda em passos fixos de 0,1 s, seja qual for o FPS da tela. */
export const STEP_SECONDS = 0.1;

/** Uma duração sorteada, em segundos: pelo menos `least`, e até `extra` a mais. */
export interface Duration { least: number; extra: number }

// ---- Andar pelo aquário ----

/** Unidades do mundo por segundo. */
export const WALK_SPEED = 60;
/** A mesma medida, para quem corre. */
export const RUN_SPEED = 145;
/** Andares por segundo. */
export const ELEVATOR_SPEED = 0.9;
/** Chance de quem acorda sair correndo. */
export const RUN_CHANCE = 0.5;
/** Distância mínima da borda da sala onde alguém para. */
export const WALL_MARGIN = 75;
/** Entre que profundidades se atravessam as salas, antes dos móveis. */
export const LANES = { from: 14, to: 80 };

// ---- Quarto ----

/** Sem cama livre, dorme-se nos tapetes, em frente a elas. */
export const RUG = { from: 34, to: 38 };
/** Segundos entre estar de pé, junto à cama, e deitado. */
export const LIE_SECONDS = 3;
/** Segundos para subir ou descer a escada do beliche. */
export const LADDER_SECONDS = 4;
/** Onde se espera o armário: dos dois lados dele (`from` e `to`), sem ficar no caminho de quem sai (`near` e `deep`). */
export const QUEUE = { from: 28, to: 58, near: 30, deep: 74 };

// ---- Trabalho e cozinha ----

/** Um turno na roda, no filtro ou no registro: longo, porque o caminho até lá também costuma ser. */
export const WORK_SECONDS: Duration = { least: 45, extra: 45 };
/** Chance de quem não achou o que queria ir trabalhar (roda, água ou cozinha), em vez de ir a uma sala vazia. */
export const WORK_CHANCE = 0.25;
/** Segundos para pegar algo na geladeira. É fixo: a porta e a mão seguem este relógio (fridgeDoor.ts). */
export const FRIDGE_SECONDS = 3.6;
/** Quem cozinha gasta uma parte pondo a comida na frigideira e outra tirando: ver PAN_SECONDS, em cooking.ts. */
export const COOK_SECONDS: Duration = { least: 8, extra: 6 };
/** Segundos para pôr a comida no buffet. Também é fixo: a pose tem começo e fim. */
export const SERVE_SECONDS = 2.8;
/** Quantos cozinham por módulo: um na geladeira, um na chapa e um no buffet. */
export const KITCHEN_GUESTS = 3;
/** Segundos à mesa, comendo. */
export const EAT_SECONDS: Duration = { least: 12, extra: 6 };
/** Segundos para se sentar ou se levantar da cadeira. */
export const SIT_SECONDS = 1.2;

// ---- Paradas rápidas, na sala de água ----

/** Segundos no bebedouro. É fixo: a pose e o jato seguem este relógio (fountains.ts). */
export const DRINK_SECONDS = 7;
/** Chance de quem vai escolher o que fazer passar antes no bebedouro, se houver um livre. */
export const DRINK_CHANCE = 0.15;
/** O mesmo, para o banheiro. */
export const TOILET_CHANCE = 0.15;

// ---- Ficar à toa e escolher a sala ----

/** Quanto dura o que não tem tempo próprio: ficar à toa ou dormir. */
export const REST_SECONDS: Duration = { least: 4, extra: 5 };
/** O Red escolhe entre as salas mais próximas, para não lotar sempre a mesma. */
export const NEARBY_ROOMS = 4;

// ---- Necessidades ----

/** Necessidade que cada atividade recupera. As que não estão aqui (trabalhar, beber água...) não recuperam nenhuma. */
export const NEED_OF: Partial<Record<Activity, keyof Needs>> = {
  sleep: 'energy',
  party: 'fun',
  eat: 'food',
};
/** Pontos que cada necessidade perde por segundo, o tempo todo. */
export const DECAY_PER_SECOND: Needs = { food: 0.45, energy: 0.3, fun: 0.4 };
/** Pontos que uma necessidade ganha por segundo, enquanto se faz o que a recupera. */
export const RECOVERY_PER_SECOND = 9;
