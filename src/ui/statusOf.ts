import { ACTIVITY_LABELS } from '../labels.ts';
import type { Resident } from '../sim/types.ts';
import { isRunning } from '../sim/world/pace.ts';

/** O que o Red faz agora, em uma frase. */
export function statusOf(resident: Resident): string {
  const { state, activity, romance, entering } = resident;
  if (entering) return 'Agora: entrar no aquário';
  if (romance) return 'Agora: namorar';
  const label = ACTIVITY_LABELS[activity];
  if (state === 'doing') return `Agora: ${label}`;
  // "Indo comer", mas "Indo ao banheiro": o rótulo já começa com "ir"
  return isRunning(resident) ? `Correndo para ${label}` : `Indo ${label.replace(/^ir /, '')}`;
}
