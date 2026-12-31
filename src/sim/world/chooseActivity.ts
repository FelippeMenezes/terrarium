import type { Activity } from '../types.ts';

/** O que um Red faz por conta própria, quando ninguém o mandou trabalhar (regra do dono). */
export const PASTIMES = ['toilet', 'drink', 'eat'] as const satisfies readonly Activity[];
export type Pastime = (typeof PASTIMES)[number];

/** O que ninguém faz logo depois de cada atividade (regras do dono): repetir a mesma, beber após a água, comer após cozinhar. */
const NOT_AFTER: Partial<Record<Activity, Pastime>> = {
  toilet: 'toilet',
  drink: 'drink',
  water: 'drink',
  eat: 'eat',
  cook: 'eat',
};

/**
 * O que o Red à toa faz agora: ir ao banheiro, beber ou comer, com a mesma chance. Trabalhar não entra no sorteio: isso
 * quem decide é o jogador. Devolve null, e ele só fica parado, se não puder fazer nada disso.
 *
 * `before`: o que acabou de fazer. `available`: o que tem lugar livre agora. `random`: sorteio de 0 a 1; use este, e não
 * Math.random(), para os testes serem repetíveis.
 */
export function chooseActivity(before: Activity, available: readonly Pastime[], random: () => number): Pastime | null {
  const options = available.filter((pastime) => pastime !== NOT_AFTER[before]);
  return options[Math.floor(random() * options.length)] ?? null;
}
