import { ATELIER, ATELIER_POSTS, onDrafting } from '../../../sim/furniture/index.ts';
import { smooth } from '../../../sim/math.ts';
import { gapeAt, PRESS, ringAt } from '../../mechanisms/atelierMachines.ts';
import { SPINE } from './body.ts';
import { turnTo } from './clinicWork.ts';
import { during, wave } from './curves.ts';
import { atBench, handAt } from './factoryWork.ts';
import type { Act } from './pose.ts';
import { seen } from './storageWork.ts';
import { add, between, scale, sub, unit, type Vec3 } from './vectors.ts';
import { WORK_YAW } from './workYaw.ts';

// O ateliê: um gesto por posto. Todos se repetem: com a sala cheia, quem acabou antes continua trabalhando até a hora da troca.

const { machine, needle, anvil, pad, drawing, costumes: { uniform, tech } } = ATELIER;

/** Onde cada gesto acontece, visto por quem trabalha. O da tesoura muda com ela: ver ringFor. */
export const ATELIER_AT = {
  // O pano, logo antes da agulha
  sew: seen(ATELIER_POSTS.sew, WORK_YAW.sew, { x: needle.x + 8, y: machine.plate + 4, depth: needle.depth - 16 }),
  // Em cima da peça de armadura
  forge: seen(ATELIER_POSTS.forge, WORK_YAW.forge, { x: anvil.x, y: anvil.height, depth: anvil.depth - 3 }),
  // O botão, no meio da placa
  wire: seen(ATELIER_POSTS.wire, WORK_YAW.wire, { x: pad.x, y: pad.y, depth: pad.depth - 4 }),
  // O meio da roupa que se desenha
  design: seen(ATELIER_POSTS.design, WORK_YAW.design, onDrafting(drawing.across, drawing.up)),
  // A cintura do traje em prova
  fit: seen(ATELIER_POSTS.fit, WORK_YAW.fit, { x: uniform.x + 7, y: 50, depth: uniform.depth - 7 }),
};

/** O meio de uma argola da tesoura, visto por quem corta. `t`: ponto da tesourada. `side`: 1 = a de cima. */
export const ringFor = (t: number, side: 1 | -1): Vec3 => seen(ATELIER_POSTS.cut, WORK_YAW.cut, ringAt(gapeAt(t), side));
/** Do punho até a palma. */
const PALM = 2.2;
/** O punho de quem segura este ponto, vindo de onde o corpo está. */
const holding = (point: Vec3): Vec3 => sub(point, scale(unit([point[0], 0, point[2]]), PALM));

/** Uma tesourada, com as duas mãos: a direita na argola de cima e a esquerda na de baixo. */
export const cut: Act = (t, b) => {
  const effort = 1 - gapeAt(t);
  const pose = atBench(b, 0.4 + effort * 0.35, wave(t));
  return {
    ...pose, head: [0.14 + effort * 0.08, 0.1, 0.04 * effort],
    arms: [handAt(b, holding(ringFor(t, -1)), [0.2, 0]), handAt(b, holding(ringFor(t, 1)), [0.2, 0])],
    gaze: [0.15, 0], mouthOpen: effort * 0.15,
  };
};

/** Guia o pano com as mãos espalmadas: acompanha-o até a agulha, recua uma mão de cada vez e recomeça. */
export const sew: Act = (t, b) => {
  const busy = during(t, 0.02, 0.98, 0.08);
  // Três passadas por turno: vai devagar, com o pano, e volta depressa
  const pass = (phase: number) => {
    const k = (((t * 3 + phase) % 1) + 1) % 1;
    return smooth(k, 0, 0.72) - smooth(k, 0.72, 1);
  };
  const lift = (phase: number) => {
    const k = (((t * 3 + phase) % 1) + 1) % 1;
    return Math.sin(smooth(k, 0.7, 1) * Math.PI) * 1.6;
  };
  const hand = (side: number, phase: number) => handAt(b, add(ATELIER_AT.sew, [side * 4.2, 1 + lift(phase), -5 + pass(phase) * 3.6]), [0.5, 0]);
  return {
    ...atBench(b, 0.7, wave(t * 2)),
    head: [0.34, 0.12, 0.05 + wave(t * 3) * 0.02 * busy],
    arms: [hand(1, 0), hand(-1, 0.5)],
    gaze: [0.1, -0.35],
  };
};

/** Do punho até o meio da cabeça do martelo: ver bake-models.mjs. */
export const HAMMER = 12;
/** Raio da cabeça dele. */
export const HAMMER_HEAD = 2.3;
/** Marteladas em cada ciclo. */
const BLOWS = 3;
/** 0 = martelo no alto; 1 = no metal. Sobe devagar e cai depressa. */
export const blowAt = (t: number) => {
  const k = (t * BLOWS) % 1;
  return smooth(k, 0.34, 0.52) * (1 - smooth(k, 0.58, 1));
};

/** Martela a peça com um alfinete de cabeça redonda, enquanto a esquerda a segura. */
export const forge: Act = (t, b) => {
  const blow = blowAt(t);
  const way = unit(between([0.12, 1, 0.05], [0.16, -0.1, 1], blow));
  // No golpe, a cabeça do martelo fica exatamente em cima da peça
  const hit = sub(add(ATELIER_AT.forge, [0, HAMMER_HEAD, 0]), scale(unit([0.16, -0.1, 1]), HAMMER));
  const hand = between(add(hit, [-1.4, 5.5, -4.5]), hit, blow);
  const pose = atBench(b, 0.5 + blow * 0.5, wave(t * 2));
  return {
    ...pose, chest: [pose.chest![0], 0.16 - blow * 0.2, 0],
    head: [0.22 + blow * 0.08, -0.05, 0],
    arms: [handAt(b, add(ATELIER_AT.forge, [5, -2, -7]), [0.4, 0]), handAt(b, hand, [0.1, 0])],
    hammer: { at: hand, way },
    gaze: [0, -0.25], eyeOpen: b.eye * (1 - blow * 0.45),
  };
};

/** Para onde se vira ao olhar o traje de luzes. */
const SUIT_TURN = turnTo(ATELIER_POSTS.wire, WORK_YAW.wire, tech);
/** Aperta o botão da placa, vê o traje acender dos pés à cabeça, comemora e o apaga. */
export const wire: Act = (t, b) => {
  const press = during(t, PRESS.on - 0.08, PRESS.on + 0.06, 0.06) + during(t, PRESS.off - 0.08, PRESS.off + 0.06, 0.06);
  const near = 1 - during(t, PRESS.on + 0.04, PRESS.off - 0.06, 0.1);
  const look = 1 - near;
  const cheer = during(t, 0.5, 0.78, 0.07);
  const shake = Math.abs(wave(t * 9)) * cheer;
  const rest = add(ATELIER_AT.wire, [-3.4, 0.5, -6.4]);
  const button = add(ATELIER_AT.wire, [0, 0, -4.4 + press * 1.8]);
  const fist: Vec3 = [-b.chest - 3.5, b.hipY + SPINE + 7 + shake * 2.4, 5];
  const pose = atBench(b, 0.35 * near, wave(t * 2));
  return {
    ...pose, hip: add(pose.hip, [0, shake * 0.5, 0]), chest: [pose.chest![0] - look * 0.12, SUIT_TURN * 0.35 * look, 0],
    head: [0.2 * near - look * 0.04 - shake * 0.06, SUIT_TURN * 0.8 * look, 0],
    arms: [handAt(b, between(add(ATELIER_AT.wire, [3, -3, -6]), [b.hip + 2, b.hipY + 3, 1], look)), handAt(b, between(between(rest, button, press), fist, cheer))],
    gaze: [0, -0.2 * near], smile: b.smile + cheer * 0.8, mouthOpen: cheer * 0.5,
  };
};

/** Comprimento de cada trecho do contorno, somado: o lápis anda sempre na mesma velocidade. */
const LENGTHS = drawing.outline.reduce<number[]>((sums, [x, y], i) => {
  const [fromX, fromY] = drawing.outline[i - 1] ?? [x, y];
  return [...sums, (sums.at(-1) ?? 0) + Math.hypot(x - fromX, y - fromY)];
}, []);
/** Onde a ponta do lápis está na folha, a partir do meio do desenho. `t`: ponto do gesto. Dá a volta na roupa, com uma parada para olhar. */
export function strokeAt(t: number): [across: number, up: number] {
  const gone = (smooth(t, 0.04, 0.42) * 0.5 + smooth(t, 0.56, 0.96) * 0.5) * LENGTHS.at(-1)!;
  const i = Math.max(1, LENGTHS.findIndex((length) => length >= gone));
  const [from, to] = [drawing.outline[i - 1]!, drawing.outline[i]!];
  const k = (gone - LENGTHS[i - 1]!) / (LENGTHS[i]! - LENGTHS[i - 1]!);
  return [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
}
/** Onde a ponta do lápis encosta, vista por quem desenha. */
export const tipAt = (t: number): Vec3 => {
  const [across, up] = strokeAt(t);
  return seen(ATELIER_POSTS.design, WORK_YAW.design, onDrafting(drawing.across + across, drawing.up + up));
};

/** Desenha a próxima roupa, na mesa inclinada: risca meio contorno, afasta o lápis e inclina a cabeça para avaliar, e risca o resto. */
export const design: Act = (t, b) => {
  const judge = during(t, 0.42, 0.56, 0.05);
  const drawing_ = 1 - judge;
  const tip = add(tipAt(t), [-judge * 2, judge * 1.5, -judge * 4.5]);
  const [across, up] = strokeAt(t);
  const scratch = wave(t * 30) * 0.1 * drawing_;
  const pose = atBench(b, 0.9 - judge * 0.5, wave(t * 2));
  return {
    ...pose, chest: [pose.chest![0] - judge * 0.06, -0.04, 0],
    // O olhar acompanha o lápis
    head: [0.16 - up * 0.008 * drawing_ - judge * 0.06, -across * 0.012 * drawing_, 0.04 + judge * 0.16],
    arms: [
      // A esquerda segura a folha; a direita desenha
      handAt(b, add(ATELIER_AT.design, [8.5, -4.5, -2.4]), [0.3, 0]),
      handAt(b, add(tip, [-2.2, 1.6 + scratch, -2.9]), [0.3, 0]),
    ],
    pencil: tip,
    gaze: [-across * 0.02, -0.15 + up * 0.015], smile: b.smile + judge * 0.4,
  };
};

/** Prende um alfinete na cintura do traje, dá um passo de corpo para trás e o avalia, com a mão no queixo. */
export const fit: Act = (t, b) => {
  const near = 1 - during(t, 0.46, 0.96, 0.1);
  const push = during(t, 0.16, 0.44, 0.08);
  const judge = 1 - near;
  const pin = add(ATELIER_AT.fit, [-1, 0.5, -9.5 + push * 2.6]);
  const chin: Vec3 = [-1.8, b.hipY + SPINE + 4.6, 8.2];
  const pose = atBench(b, 0.55 * near, wave(t * 2));
  return {
    ...pose, hip: add(pose.hip, [0, 0, -judge * 1.4]), chest: [pose.chest![0] - judge * 0.16, 0, 0],
    head: [0.18 * near - 0.04 * judge, 0, judge * 0.2 * wave(t * 2)],
    arms: [
      handAt(b, between(add(ATELIER_AT.fit, [4.5, 0, -3]), [-2.2, b.hipY + 7, 7.4 + b.belly * 0.6 + b.bust * 0.6], judge)),
      handAt(b, between(pin, chin, judge), [0.3, 0]),
    ],
    // Depois de preso, o alfinete fica no traje
    needle: near > 0.95 && t < 0.44 ? { at: pin, way: unit([0.1, -0.05, 1]) } : undefined,
    gaze: [0, -0.15 * near], smile: b.smile + judge * 0.3,
  };
};
