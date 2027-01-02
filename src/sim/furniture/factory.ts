// A fábrica de armas (`factory`): uma oficina moderna feita de ferramentas e objetos de verdade, no tamanho real. Só existe no tamanho
// grande (regra do dono; ver sizesOf, em modules.ts). Por isso todo `x` é a partir do meio da sala, e não do módulo.
//
// As armas são as do catálogo (residents/weapons.ts), mas aqui ainda são enfeite. Os Reds se revezam em seis postos (world/shiftRoutine.ts). Todo
// objeto fica atrás de onde se anda (há testes), e por isso nada aqui é obstáculo nem precisa de recorte no modo de imagens.

import { CM, RED_HEIGHT_CM } from '../aquarium/map.ts';
import type { PlacedSpot } from './spots.ts';

/** O que se faz na fábrica: cada tarefa é também o nome do posto. */
export type FactoryTask = 'bench' | 'panel' | 'belt' | 'spar' | 'print' | 'fly';
/**
 * O ciclo (regra do dono: seis pontos diferentes). Vai por um lado da sala e volta pelo outro: assim não há uma volta comprida, de ponta a
 * ponta, no fim.
 */
export const FACTORY_TASKS: readonly FactoryTask[] = ['bench', 'panel', 'belt', 'spar', 'print', 'fly'];

/** Os objetos. `x`: a partir do meio da sala; `y`, do piso; `depth`, do vidro até o meio do objeto. */
export const FACTORY = {
  /**
   * A impressora 3D, no meio da sala e do maior tamanho que cabe: o que a limita é a saída de ar do teto. Quatro barras roscadas, um trilho
   * de gaveta e o bico de uma pistola de cola quente. `nozzle`: a altura da ponta dele, que é até onde o robô já foi impresso.
   */
  printer: { x: 0, depth: 176, halfWidth: 168, halfDepth: 48, base: 14, top: 166, bed: 19, nozzle: 79, rod: 0.4 * CM },
  /** O robô pela metade: o mesmo REDBOT, do mesmo tamanho (1 = igual; pedido do dono: antes era 28% maior). */
  print: { scale: 1 },
  /**
   * O REDBOT, da altura de um Red: treina com eles, e se esquiva dos socos (mechanisms/factoryMachines.ts). De costas para a parede do
   * fundo, virado para o vidro (pedido do dono). Metade da largura dele, de ombro a ombro, e quanto as costas e as mãos saem do meio.
   */
  robot: { x: 452, depth: 137, halfWidth: 17, back: 5.6, front: 11.6, height: RED_HEIGHT_CM * CM },
  /** O drone que se pilota, de 5,5 cm, pousado no chão. `half`: metade dele, com as hélices. */
  drone: { x: -272, depth: 150, half: 2.75 * CM },
  /** Peças de robô e de drone espalhadas no chão. `half`: até onde cada monte vai. */
  scraps: { half: 2.6 * CM, at: [{ x: -205, depth: 152, turn: 0.35 }, { x: 203, depth: 150, turn: -0.3 }, { x: 533, depth: 152, turn: -0.15 }] },
  /** A bancada: uma régua de madeira em cima de duas baterias de 9 V (2,6 x 1,7 x 4,8 cm), com um torno de hobby que segura o arco. */
  bench: { x: -474, depth: 140, halfWidth: 7 * CM, halfDepth: 1.6 * CM, height: 4.8 * CM, thick: 0.4 * CM },
  /** O painel da impressora: um multímetro de bolso de 6,6 x 12 cm, apoiado nela. `dial`: a altura do meio do botão giratório. */
  meter: { x: -126, depth: 119, halfWidth: 3.3 * CM, height: 12 * CM, thick: 2 * CM, lean: 0.1, dial: 48 },
  /** A esteira: uma correia dentada de 2,5 cm em volta de rolamentos de 2,2 cm, em cima de parafusos. `height`: a de cima dela. */
  belt: { x: 314, depth: 140, halfWidth: 9 * CM, halfDepth: 1.25 * CM, height: 46, roller: 1.1 * CM },
  /** Um paquímetro de 23 cm, pendurado na parede do fundo. */
  caliper: { x: 322, y: 128, halfWidth: 11.5 * CM },
  /** Papel quadriculado com o projeto de um rifle, preso com fita, na parede do fundo. */
  blueprint: { x: -238, y: 126, halfWidth: 5.5 * CM, halfTall: 3.9 * CM },
  /** Armas prontas, na parede do fundo, cada uma em dois pregos: de baixo para cima, a espingarda, o rifle de pregador e um arco. */
  rack: { x: -474, y: [88, 116, 147] },
  /** Chaves Allen, da maior para a menor, penduradas na parede do fundo. */
  keys: { x: 494, y: 152, long: [7, 6, 5, 4.2], gap: 2 * CM },
};
/** Metade da largura da arma mais comprida que há na parede. */
export const RACK_HALF = 3.9 * CM;
/** A altura do que está preso no torno. */
export const VISE_HEIGHT = FACTORY.bench.height + FACTORY.bench.thick + 2 * CM;

/** Onde cada um trabalha: perto do objeto, porque o braço de um Red alcança uns 3,5 cm, e um pouco de lado, para se ver o que ele faz. */
export const FACTORY_POSTS: Record<FactoryTask, { x: number; depth: number }> = {
  bench: { x: FACTORY.bench.x - 14, depth: 109 },
  panel: { x: -98, depth: 84 },
  belt: { x: FACTORY.belt.x - 12, depth: 110 },
  // A distância é a de um braço esticado: mais perto, o soco sairia para cima. Na diagonal, porque bem na frente do robô o Red o esconderia
  spar: { x: FACTORY.robot.x + 26, depth: FACTORY.robot.depth - 27 },
  print: { x: 96, depth: 96 },
  fly: { x: FACTORY.drone.x - 55, depth: 108 },
};

/** Os seis lugares da sala, na ordem do ciclo. */
export const factorySpotsOf = (): PlacedSpot[] => FACTORY_TASKS.map((kind) => ({ kind, ...FACTORY_POSTS[kind] }));
