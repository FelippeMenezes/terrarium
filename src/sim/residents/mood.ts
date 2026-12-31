// O jeito de cada Red: como ele anda, corre, espera e que cara faz. Não é escolhido por ninguém: sai da energia dele e de
// gostar ou não do trabalho em que está. Estas regras são do dono do jogo.

import type { Activity, Resident } from '../types.ts';
import { ATTRIBUTE_IDS, type AttributeId, type Attributes } from './attributes.ts';

/** A energia cheia. Todo Red criado pelo jogador chega assim. */
export const FULL_ENERGY = 100;
/** A energia é pensada em quatro partes iguais. O jeito muda ao passar da primeira e da última. */
const QUARTER = FULL_ENERGY / 4;
/** Até aqui, o Red está exausto. */
export const LOW_ENERGY = QUARTER;
/** Daqui para cima, está bem disposto. */
export const HIGH_ENERGY = QUARTER * 3;

/** Os jeitos que vêm da energia. */
export type EnergyMood =
  /** Saudável: postura reta e passo solto. Com mais de 75%. */
  | 'healthy'
  /** Cansado: curvado, quase arrastando os pés. Entre 25% e 75%. */
  | 'tired'
  /** Exausto: tropeça de sono e para para tomar fôlego. Com menos de 25%. */
  | 'exhausted';
/** Todos os jeitos. Insatisfeito é o de quem trabalha no que não combina com ele. */
export type Mood = EnergyMood | 'dissatisfied';

/**
 * A habilidade que combina com cada trabalho. Também decide quem dá a vez na sala cheia (world/workPosts.ts). Ambiente de
 * trabalho novo entra aqui.
 * Lábia, Raciocínio, Estamina e Sorte ainda não têm o seu.
 */
export const WORK_ATTRIBUTE: Partial<Record<Activity, AttributeId>> = {
  generate: 'vigor',
  cook: 'agility',
  water: 'observation',
};

/** Esta habilidade é a maior dele? No empate, todas as empatadas contam. */
const isBest = (attributes: Attributes, id: AttributeId): boolean =>
  ATTRIBUTE_IDS.every((other) => attributes[other] <= attributes[id]);

/** Esta atividade é um trabalho que não combina com ele? Vale desde que decide ir até lá. */
export function dislikes({ attributes, activity }: Pick<Resident, 'attributes' | 'activity'>): boolean {
  const wanted = WORK_ATTRIBUTE[activity];
  return wanted !== undefined && !isBest(attributes, wanted);
}

/** Já está trabalhando, e não a caminho? Quem cozinha continua no trabalho enquanto leva a comida de um lugar a outro. */
const isWorking = ({ state, activity, meal }: Pick<Resident, 'state' | 'activity' | 'meal'>): boolean =>
  WORK_ATTRIBUTE[activity] !== undefined && (state === 'doing' || meal !== null);

/** O jeito que a energia dá. Exatamente 25% ou 75% ficam na faixa do meio. */
export function energyMood({ energy }: Pick<Resident, 'energy'>): EnergyMood {
  if (energy > HIGH_ENERGY) return 'healthy';
  return energy < LOW_ENERGY ? 'exhausted' : 'tired';
}

/** O jeito dele agora. A insatisfação cobre o saudável e o cansado, mas não o exausto: sem forças, nem reclamar ele reclama. */
export function moodOf(resident: Pick<Resident, 'energy' | 'attributes' | 'activity' | 'state' | 'meal'>): Mood {
  const mood = energyMood(resident);
  return mood !== 'exhausted' && isWorking(resident) && dislikes(resident) ? 'dissatisfied' : mood;
}
