import { WATER_POSTS } from '../../sim/furniture/index.ts';
import type { Resident } from '../../sim/types.ts';
import { ROMANCE } from '../../sim/residents/romance.ts';
import { throwWay } from '../mechanisms/circuitMachines.ts';
import { toiletYaw } from '../mechanisms/toilets.ts';
import { WORK_YAW } from './poses/index.ts';

/**
 * Para onde se vira quem está em um lugar da sala de água, da cozinha, da mesa, do depósito, do ambiente clínico, do laboratório, da fábrica, do ateliê, da academia, do estande de tiro, da sala de cardio, da de circuito ou do quarto, ou no banheiro: positivo = direita.
 * null: em nenhum deles.
 */
export function workYaw({
  spot,
  state,
  stool,
  seated,
  elapsed,
  romance,
  targetX,
  moduleAt,
}: Pick<Resident, 'spot' | 'state' | 'stool' | 'seated' | 'elapsed' | 'romance' | 'targetX' | 'moduleAt'>): number | null {
  // Também ao se sentar e ao se levantar, quando `spot` já pode ser o próximo lugar
  if (stool === 'desk' && seated > 0) return WORK_YAW.write;
  if (stool && seated > 0) return stool === 'stoolBack' ? WORK_YAW.eat : WORK_YAW.eatAway;
  if (state !== 'doing') return null;
  switch (spot) {
    case 'filter':
      return WORK_YAW.inspect;
    case 'valve':
      return -Math.sign(WATER_POSTS.valve.x) * WORK_YAW.valve;
    case 'stove':
      return WORK_YAW.cook;
    case 'fridge':
      return -WORK_YAW.fetch;
    case 'buffet':
      return WORK_YAW.serve;
    // Do lado direito do buffet, virado para a esquerda
    case 'buffetSide':
      return -WORK_YAW.take;
    // De frente para o par; e, para subir na cama, de costas para ela
    case 'bedside': {
      if (elapsed >= ROMANCE.kiss.to) return WORK_YAW.climb;
      return -(romance?.side ?? 1) * (elapsed < ROMANCE.kiss.from ? WORK_YAW.chat : WORK_YAW.kiss);
    }
    case 'drawer':
    case 'tin':
    case 'pills':
      return WORK_YAW[spot];
    case 'blisters':
      return WORK_YAW.browse;
    case 'watch':
      return WORK_YAW.ponder;
    case 'compute':
      return WORK_YAW[spot];
    case 'quantum':
      return WORK_YAW.examine;
    case 'ray':
      return WORK_YAW.shock;
    case 'bench':
      return WORK_YAW.assemble;
    case 'panel':
      return WORK_YAW.tune;
    case 'belt':
      return WORK_YAW.pack;
    case 'spar':
    case 'fly':
    case 'cut':
    case 'sew':
    case 'forge':
    case 'wire':
    case 'design':
    case 'fit':
    case 'lift':
    case 'pull':
    case 'rifle':
    case 'bow':
    case 'ropes':
      return WORK_YAW[spot];
    case 'flip':
      return throwWay({ spot, targetX, moduleAt }) * WORK_YAW.flip;
    case 'bike':
      return WORK_YAW.pedal;
    // Na esteira, como na roda de hamster: um pouco para o vidro, para o rosto aparecer
    case 'treadmill':
      return Math.PI / 2 - 0.14;
    // O robô na impressora fica à esquerda dele
    case 'print':
      return -WORK_YAW.inspect;
    case 'fountain':
      return WORK_YAW.drink;
    case 'toilet':
      return toiletYaw(elapsed);
    default:
      return null;
  }
}
