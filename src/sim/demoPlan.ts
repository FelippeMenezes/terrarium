import { type Placement, readPlan } from './layout.ts';

/**
 * O aquário que abre com o jogo, até o jogador poder construir. É desenhado à mão, e não sorteado, porque o
 * dono escolheu o lugar de cada sala.
 *
 * Um texto por andar, de cima para baixo, e uma letra por módulo: g = gerar energia, s = quarto,
 * i = vazia e aberta, x = vazia e trancada, | = elevador.
 *
 * As salas abertas são só as do caminho mais curto entre os quartos e as salas de energia. Mudou um elevador?
 * O caminho pode mudar junto: o teste avisa. Salas iguais e vizinhas se fundem, e por isso há um elevador
 * entre os tamanhos.
 */
const FLOOR_PLANS = [
  'ggg|gg|gxxx',
  'xxx|xx|xxxx',
  'xxx|xx|xxxx',
  'xxxx|x|xxxx',
  'xxxx|x|xxxx',
  'xxxx|x|xxxx',
  'xxxx|x|xxxx',
  'xxx|xx|xxxx',
  'xxx|xx|xxxx',
  'xxx|xx|xxxx',
  'xxx|xx|xxxx',
  'xxx|ii|xxxx',
  'xxx|x|x|x|x|x',
  'xxx|i|i|i|i|x',
  'xxxxx|xxx|x',
  'xxxxx|xxx|x',
  'xxxxx|xxx|x',
  'xxxxx|xxx|x',
  'xxx|x|x|x|x|x',
  'xxx|x|x|x|x|x',
  'xxx|i|i|i|i|x',
  'xxx|xx|xxxx',
  'xxx|xx|xxxx',
  'xxx|xx|xxxx',
  'sss|ss|sxxx',
];

export const demoPlan = (): Placement[] => readPlan(FLOOR_PLANS);
