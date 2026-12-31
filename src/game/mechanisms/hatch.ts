import type { Layout } from '../../sim/aquarium/layout.ts';
import { HATCH } from '../../sim/furniture/index.ts';
import { lerp, smooth } from '../../sim/math.ts';
import type { Hatch } from '../../sim/world/WorldState.ts';
import { WALL_WIDTH } from '../scenery/rooms.ts';

// A tampa de pote de biscoito da sala de entrada: a forma e o movimento, iguais nos dois modos de desenho. Quando ela abre é
// a simulação que decide (sim/world/arrivals.ts).
//
// Lugares: `x` a partir da borda esquerda da sala, crescendo para dentro dela. Na face da tampa, cada ponto é uma
// distância do meio: para o lado (profundidade) e para cima.

/** Onde a boca de vidro começa, dentro da sala, e onde termina, do lado de fora. */
export const MOUTH = { from: WALL_WIDTH + HATCH.reach, to: WALL_WIDTH - 6 };
/** A claridade da casa, logo atrás. O Red espera além dela: ao entrar, parece sair da luz. */
export const DAYLIGHT = { x: 10, middle: '#fffbe6', edge: '#e8c98c' };
/** Raio da tampa: sobra uma folga até o vidro. */
export const LID_RADIUS = HATCH.radius - 1.5;

/** Quando, na abertura, ela já se soltou da rosca e começa a ser levantada. */
const LOOSE = 0.72;
const TURNS = 2;
/**
 * Onde ela está fechada e solta. São só 1,3 cm, como em uma rosca de verdade: mais fundo, sumiria no gargalo e não se veria
 * o giro. Solta, já saiu dele, e pode subir.
 */
const TRAVEL = { closed: WALL_WIDTH + 3, loose: WALL_WIDTH - 8 };

/** Onde está a tampa neste quadro. */
export interface LidPlace { x: number; angle: number; up: number }

/**
 * `open`: de 0 a 1. Primeiro ela gira e recua ao mesmo tempo, como toda tampa de rosca; solta, é levada para cima. Quem está
 * dentro vê o giro para a direita: do lado de fora, é para a esquerda que se abre.
 */
export function lidAt(open: number): LidPlace {
  const unscrewed = smooth(open, 0, LOOSE);
  return {
    x: lerp(TRAVEL.closed, TRAVEL.loose, unscrewed),
    angle: unscrewed * TURNS * Math.PI * 2,
    up: smooth(open, LOOSE, 1) * HATCH.radius * 2.6,
  };
}

/** Uma mancha de cor na face da tampa. `points`: em volta dela, sem reentrâncias, para poder ser cortada em triângulos. */
export interface LidPatch { color: string; points: [aside: number, up: number][]; metal: boolean }

/** Quantos lados tem um círculo grande. */
const SIDES = 48;
const ellipse = (aside: number, up: number, radius: number, sides: number, wobble = 0): LidPatch['points'] =>
  Array.from({ length: sides }, (_, i) => {
    const angle = (i / sides) * Math.PI * 2;
    const reach = radius * (1 + wobble * Math.sin(angle * 5 + 1) + wobble * 0.7 * Math.sin(angle * 8));
    return [aside + Math.cos(angle) * reach, up + Math.sin(angle) * reach];
  });
const circle = (radius: number, color: string, metal = true): LidPatch => ({ color, metal, points: ellipse(0, 0, radius, SIDES) });
/** Um dente da borda serrilhada: é o que os dedos agarram, e o que mostra que a tampa gira. */
const ridge = (i: number, count: number): LidPatch => {
  const [from, to] = [i, i + 0.5].map((at) => (at / count) * Math.PI * 2) as [number, number];
  const at = (angle: number, radius: number): [number, number] => [Math.cos(angle) * radius, Math.sin(angle) * radius];
  const [inner, outer] = [LID_RADIUS - 8, LID_RADIUS];
  return { color: '#8a6420', metal: true, points: [at(from, inner), at(from, outer), at(to, outer), at(to, inner)] };
};

/**
 * De baixo para cima: lata dourada, com a borda serrilhada, dois frisos e um biscoito com gotas de chocolate no meio. O
 * biscoito é torto, e as gotas, desiguais: em uma tampa lisa, não se veria o giro.
 */
export const LID: readonly LidPatch[] = [
  circle(LID_RADIUS, '#c99a3c'),
  ...Array.from({ length: 36 }, (_, i) => ridge(i, 36)),
  circle(LID_RADIUS - 8, '#7c5a1c'),
  circle(LID_RADIUS - 10, '#e0b552'),
  circle(LID_RADIUS - 19, '#a67c2c'),
  circle(LID_RADIUS - 20.5, '#b3262a', false),
  { color: '#8f5a26', metal: false, points: ellipse(0, 0, 36, 40, 0.018) },
  { color: '#d2954a', metal: false, points: ellipse(0, 0.8, 34, 40, 0.02) },
  ...([[-15, 14, 6], [9, 20, 5], [20, 2, 6.5], [-2, 1, 5], [-22, -6, 4.5], [-9, -19, 6], [11, -17, 5]] as const).map(
    ([aside, up, radius]): LidPatch => ({ color: '#4a2614', metal: false, points: ellipse(aside, up, radius, 9, 0.05) }),
  ),
];

/** A tampa como aparece agora, entre um passo e outro da simulação. */
export class HatchLid {
  /** De 0 a 1. */
  open = 0;
  /** Mexeu-se neste quadro. */
  moving = false;
  /** O lugar dela no mapa: a borda esquerda da sala e o andar. null: este aquário não tem entrada. */
  readonly place: { left: number; floor: number } | null;

  constructor(layout: Layout, private readonly hatch: Hatch) {
    this.place = layout.entrance;
  }

  /** `progress`: de 0 a 1, quanto do próximo passo da simulação já passou. */
  update(progress: number): void {
    const open = lerp(this.hatch.previousOpen, this.hatch.open, progress);
    this.moving = open !== this.open;
    this.open = open;
  }
}
