import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { CM } from '../../sim/aquarium/map.ts';
import { RANGE, RANGE_POSTS, RANGE_TASKS, type RangeTask } from '../../sim/furniture/index.ts';
import { smooth } from '../../sim/math.ts';
import { WEAPONS } from '../../sim/residents/weapons.ts';
import type { Resident } from '../../sim/types.ts';
import { ROUND_SECONDS } from '../../sim/world/settings.ts';
import { CHARACTER_SCALE } from '../residents/characters.ts';
import { add, apply, type Mat3, mul, rotX, rotY, type Vec3 } from '../residents/poses/vectors.ts';

// O que se mexe no estande de tiro: o alvo de cada raia, o clarão e os furos. Aqui ficam só as contas. As poses do Red (poses/rangeWork.ts) e
// os dois modos de desenho leem os mesmos tempos: é o que faz o coice e o clarão saírem juntos.
//
// `t`: ponto da rodada, de 0 a 1. Onde cada tiro acerta é só enfeite: não depende da Observação de quem atira, porque essa regra é do dono.

const { shot, target } = RANGE;

/** Em que ponto da rodada sai cada tiro. O arco precisa de mais tempo entre um e outro, para pegar a flecha e puxar a corda. */
export const SHOTS: Record<RangeTask, readonly number[]> = { rifle: [0.28, 0.42, 0.56], bow: [0.24, 0.46, 0.68] };
/** Segundos em que se vê o clarão do rifle, que atira fósforos. A munição voando foi feita, e o dono a tirou. */
const FLASH = 0.09;
/** Entre estes pontos da rodada, o alvo dá meia-volta e mostra o outro lado, sem furos. */
export const SPIN = { from: 0.8, to: 0.9 };

/** Quanto a arma já foi erguida: 0 = baixa; 1 = apontada para o alvo. Desce logo depois do último tiro. */
export function raisedAt(task: RangeTask, t: number): number {
  const last = SHOTS[task].at(-1)!;
  return smooth(t, 0.04, 0.17) * (1 - smooth(t, last + 0.06, last + 0.16));
}
/** O coice, de 0 a 1: sobe de uma vez e volta devagar. */
export const kickAt = (task: RangeTask, t: number): number => Math.max(...SHOTS[task].map((at) => {
  const seconds = (t - at) * ROUND_SECONDS;
  return smooth(seconds, 0, 0.06) * (1 - smooth(seconds, 0.08, 0.3));
}));

/** O tamanho do coice: quanto a mão sobe e recua (na régua do Red), e quanto o cano se ergue, em radianos. O do arco é bem menor. */
export const KICK = { up: 1.3, back: 1.7, tilt: 0.42 };
export const KICK_OF: Record<RangeTask, number> = { rifle: 1, bow: 0.25 };
/** A arma de cada raia. */
export const LANE_WEAPON = { rifle: 'pegRifle', bow: 'bow' } as const;
/**
 * Onde a mão segura a arma apontada, na régua e no espaço do corpo do Red: x = para a esquerda dele, z = para o alvo. O rifle vai junto ao
 * corpo, do lado direito, com a traseira embaixo do braço; no arco, a flecha passa rente ao pescoço.
 */
export const GRIP: Record<RangeTask, Vec3> = { rifle: [-6.5, 35, 3.5], bow: [-3.4, 43.5, 13] };
/** 1 cm, na régua do Red. */
const REAL = CM / CHARACTER_SCALE;
/** O alvo, no espaço do corpo de quem atira: bem em frente, na altura da mosca. */
export const BULL_AT: Vec3 = [0, (target.y + target.bull) / CHARACTER_SCALE, Math.hypot(shot.x, shot.depth) / CHARACTER_SCALE];

/** O giro da arma apontada para a mosca: um pouco para dentro, porque ela não está no meio do corpo, e um pouco para baixo. */
export function aimOf(task: RangeTask, kick = 0): Mat3 {
  const [x, y, z] = GRIP[task];
  const far = BULL_AT[2] - z;
  const [, up] = WEAPONS[LANE_WEAPON[task]].muzzle;
  return mul(rotY(Math.atan2(BULL_AT[0] - x, far)), rotX(Math.atan2(y + up * REAL - BULL_AT[1], far) - kick * KICK.tilt));
}
/** A boca do cano, com a arma apontada, no espaço do corpo. `kick`: o coice, para o clarão não se soltar do cano. */
export function muzzleOf(task: RangeTask, kick = 0): Vec3 {
  const [out, up] = WEAPONS[LANE_WEAPON[task]].muzzle;
  return add(add(GRIP[task], [0, kick * KICK.up, -kick * KICK.back]), apply(aimOf(task, kick), [0, up * REAL, out * REAL]));
}
/** Um ponto do espaço do corpo de quem atira, a partir do posto dele, na régua da sala. */
export function inLane([x, y, z]: Vec3): { x: number; y: number; depth: number } {
  const long = Math.hypot(shot.x, shot.depth);
  const [right, deep] = [shot.x / long, shot.depth / long];
  return { x: (z * right - x * deep) * CHARACTER_SCALE, y: y * CHARACTER_SCALE, depth: (z * deep + x * right) * CHARACTER_SCALE };
}

/** Um sorteio que dá sempre o mesmo número para a mesma entrada: o furo não pode mudar de lugar entre um quadro e outro. */
const scatter = (seed: number): number => {
  const v = Math.sin(seed * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Quantas rodadas têm furos em lugares diferentes, antes de se repetirem. O modo de imagens guarda uma foto de cada. */
export const PATTERNS = 4;
/** Onde o tiro acerta, a partir do meio do cartão. Perto da mosca, e sempre no peito da silhueta. */
export function holeOf(task: RangeTask, pattern: number, index: number): { x: number; y: number } {
  const seed = RANGE_TASKS.indexOf(task) * 100 + (pattern % PATTERNS) * 10 + index;
  const [angle, far] = [scatter(seed) * Math.PI * 2, 2.5 + scatter(seed + 0.5) * 8.5];
  return { x: Math.cos(angle) * far, y: target.bull + Math.sin(angle) * far };
}

/** Uma raia agora. `t`: ponto da rodada, ou null com ela parada; `pattern`: ver holeOf; `hits`: quantos furos o alvo tem. */
export interface Lane { t: number | null; pattern: number; hits: number; firing: boolean }
/** O que se mexe em um módulo do estande. `x`: o meio dele. */
export interface RangeUnit { room: Room; x: number; floor: number; lanes: Record<RangeTask, Lane> }
type Visitor = Pick<Resident, 'spot' | 'state' | 'targetX' | 'targetFloor' | 'elapsed'>;

export const rangeUnitsOf = (layout: Layout): RangeUnit[] => layout.rooms
  .filter(({ activity }) => activity === 'range')
  .flatMap((room) => layout.modulesOf(room).map((x) => {
    const idle = (): Lane => ({ t: null, pattern: 0, hits: 0, firing: false });
    return { room, x, floor: room.floor, lanes: { rifle: idle(), bow: idle() } };
  }));

/** Quantos tiros já acertaram o alvo neste ponto da rodada. */
const landed = (task: RangeTask, t: number): number => SHOTS[task].filter((at) => t >= at).length;

/**
 * Move tudo. `late`: segundos que ainda faltam para o próximo passo da simulação, para andar junto com o Red, que também é suavizado. Se ele vai
 * embora no meio da rodada, o alvo ainda dá a meia-volta, e a raia fica pronta para o próximo. Devolve se algo se mexeu.
 */
export function moveRange(units: readonly RangeUnit[], residents: readonly Visitor[], delta: number, late = 0): boolean {
  let moving = false;
  for (const unit of units) for (const task of RANGE_TASKS) {
    const lane = unit.lanes[task];
    const visitor = residents.find(({ spot, state, targetX, targetFloor }) => spot === task && state === 'doing'
      && targetFloor === unit.floor && Math.abs(targetX - unit.x - RANGE_POSTS[task].x) < 1);
    if (!visitor && lane.t === null) continue;
    moving = true;
    lane.firing = !!visitor;
    if (visitor) {
      const rounds = Math.max(0, visitor.elapsed - late) / ROUND_SECONDS;
      lane.pattern = Math.floor(rounds) % PATTERNS;
      lane.t = rounds % 1;
      lane.hits = landed(task, lane.t);
    } else {
      // Sem furo nenhum, não há o que trocar
      const next = Math.max(lane.t!, SPIN.from) + delta / 1000 / ROUND_SECONDS;
      lane.t = lane.hits === 0 || next >= SPIN.to ? null : next;
      if (lane.t === null) lane.hits = 0;
    }
  }
  return moving;
}

/** O que se vê de uma raia neste instante. */
export interface LaneView {
  /** Giro do alvo em volta do fio, e o balanço de quando é atingido, em radianos. */
  spin: number; sway: number;
  holes: { x: number; y: number }[];
  /** Há um clarão na boca do cano? */
  flash: boolean;
  /** O coice da arma: ver kickAt. */
  kick: number;
}
export function viewOf(task: RangeTask, { t, pattern, hits, firing }: Lane): LaneView {
  const now = t ?? 0;
  /** Segundos desde o último tiro. */
  const since = (now - (SHOTS[task].filter((at) => at <= now).at(-1) ?? 1)) * ROUND_SECONDS;
  const fired = firing && since >= 0;
  const turned = smooth(now, SPIN.from, SPIN.to);
  return {
    spin: turned * Math.PI,
    sway: fired ? 0.11 * Math.sin(since * 11) * Math.exp(-since * 4) : 0,
    // Na metade da volta o cartão está de perfil: é quando os furos somem
    holes: turned < 0.5 ? Array.from({ length: hits }, (_, i) => holeOf(task, pattern, i)) : [],
    kick: firing ? kickAt(task, now) * KICK_OF[task] : 0,
    flash: fired && task === 'rifle' && since < FLASH,
  };
}
