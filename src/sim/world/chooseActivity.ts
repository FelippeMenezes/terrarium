import type { Activity, Resident } from '../types.ts';

/** O que se sabe na hora de decidir. */
interface DecisionContext {
  /** Quantos OUTROS Reds estão fazendo, ou indo fazer, cada atividade. */
  crowd: Record<Activity, number>;
  /** Sorteio de 0 a 1. Use este, e não Math.random(), para os testes serem repetíveis. */
  random: () => number;
}

const ACTIVITIES: Activity[] = ['eat', 'sleep', 'party'];

/**
 * TODO(Felippe): esta é a parte central do jogo, e é sua.
 *
 * Decide o que o Red faz quando termina a atividade atual.
 * Hoje é só um sorteio, que ignora necessidades e personalidade.
 *
 * Você tem em mãos:
 *   resident.needs        food, energy e fun, de 0 (crítico) a 100 (ótimo)
 *   resident.personality  'glutton' | 'lazy' | 'social' | 'grumpy'
 *   context.crowd         quanta gente há em cada atividade
 *
 * Perguntas para decidir antes de codar:
 *   - Um preguiçoso morrendo de fome dorme ou come?
 *   - O ranzinza foge de multidão até quando?
 *   - O que acontece em caso de empate?
 */
export function chooseActivity(_resident: Resident, context: DecisionContext): Activity {
  const index = Math.floor(context.random() * ACTIVITIES.length);
  return ACTIVITIES[index] ?? 'party';
}
