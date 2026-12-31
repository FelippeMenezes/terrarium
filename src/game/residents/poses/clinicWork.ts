import { BACK_WALL } from '../../../sim/aquarium/map.ts';
import { BLISTERS, CLINIC, CLINIC_PATHS } from '../../../sim/furniture/index.ts';
import { smooth } from '../../../sim/math.ts';
import { SPINE } from './body.ts';
import { seenFrom } from './cooking.ts';
import { during, wave } from './curves.ts';
import { type Act, type Arm, planted, roomy } from './pose.ts';
import { WORK_YAW } from './workYaw.ts';

// O ambiente clínico: olhar as cartelas, uma por uma, e pensar diante do relógio e do esqueleto.

/** Quanto a cabeça gira para olhar um ponto do módulo, de quem está neste lugar. Positivo: para a esquerda dele. */
export const turnTo = (post: { x: number; depth: number }, yaw: number, { x, depth }: { x: number; depth: number }): number => {
  const [aside, ahead] = seenFrom(post, yaw, x, depth);
  return Math.atan2(aside, ahead);
};

const AT_CARDS = CLINIC_PATHS.blisters.at(-1)!;
/** Para onde se vira ao olhar cada cartela, da esquerda para a direita. */
export const CARD_TURNS = BLISTERS.map(({ x }) => turnTo(AT_CARDS, WORK_YAW.browse, { x, depth: BACK_WALL - 6 }));

/** Curva-se um pouco e olha as três cartelas, apontando para a que está lendo; mãos atrás das costas entre uma e outra. */
export const browse: Act = (t, b) => {
  const [first, second, third] = CARD_TURNS as [number, number, number];
  const near = smooth(t, 0, 0.12) * (1 - smooth(t, 0.88, 1));
  const turn = near * (first + (second - first) * smooth(t, 0.32, 0.42) + (third - second) * smooth(t, 0.64, 0.74));
  const point = during(t, 0.42, 0.66, 0.07);
  const breathing = wave(t * 2);
  // A direita aponta para a do meio, e desce de uma linha para a outra
  const pointing: Arm = {
    swing: 0.1, out: 0.2 + roomy(b), bend: 0.4, wrist: [0.1, 0], reach: point,
    to: [-2 + Math.sin(second) * 9, b.hipY + SPINE + 1 - smooth(t, 0.46, 0.64) * 5, 15],
  };
  return {
    hip: [0, b.hipY - 0.2, -near * 1.2], pelvis: [0.04 + near * 0.12, turn * 0.15, 0],
    chest: [0.05 + near * 0.26 + breathing * 0.01, turn * 0.4, 0],
    head: [0.05 + near * 0.26, turn * 0.95, 0.04 * near],
    feet: [planted(b, 1, 0.6), planted(b, -1, -0.6, 0.34)],
    arms: [
      // A esquerda na cintura
      { swing: 0, out: 0.2 + roomy(b), bend: 0.4, to: [b.hip + 1.5, b.hipY + 3.2, 0.4], reach: near, elbow: [1, 0.1, -0.5], wrist: [0.2, 0] },
      pointing,
    ],
    gaze: [0, -0.3 * near], breath: breathing * 0.4,
  };
};

const AT_WATCH = CLINIC_PATHS.watch.at(-1)!;
/** Para onde se vira ao olhar o relógio e o esqueleto. */
export const WATCH_TURN = turnTo(AT_WATCH, WORK_YAW.ponder, { x: CLINIC.watch.x, depth: BACK_WALL });
export const SKELETON_TURN = turnTo(AT_WATCH, WORK_YAW.ponder, CLINIC.skeleton);

/** Ergue a cabeça para o relógio, olha o esqueleto de cima a baixo e pensa, com a mão no queixo. */
export const ponder: Act = (t, b) => {
  const watch = smooth(t, 0, 0.08) * (1 - smooth(t, 0.3, 0.38));
  const bones = smooth(t, 0.3, 0.38) * (1 - smooth(t, 0.6, 0.68));
  const think = smooth(t, 0.6, 0.68) * (1 - smooth(t, 0.93, 1));
  /** A mão vai ao queixo já diante do esqueleto. */
  const chin = smooth(t, 0.42, 0.52) * (1 - smooth(t, 0.93, 1));
  const turn = watch * WATCH_TURN + bones * SKELETON_TURN - think * 0.45;
  const scan = smooth(t, 0.4, 0.58);
  const breathing = wave(t * 3);
  const nod = wave(t * 9) * 0.035 * think;
  const lean = 0.03 + chin * 0.05;
  const chinAt: [number, number, number] = [Math.sin(turn) * 5.5 - 1.6, b.hipY + SPINE + 2.4, 7.2 + b.bust * 0.3];
  return {
    hip: [0.5, b.hipY - 0.15, 0], pelvis: [0.02, turn * 0.12, 0.04],
    chest: [lean - watch * 0.08 + breathing * 0.012, turn * 0.42, -0.03],
    head: [0.02 - watch * 0.46 + bones * (scan * 0.3 - 0.08) + think * 0.14 + nod, turn, think * 0.12],
    feet: [planted(b, 1, -0.3), planted(b, -1, 1.2, 0.36)],
    arms: [
      // A esquerda cruza a barriga e apoia o cotovelo da direita, que vai ao queixo
      { swing: 0.1, out: 0.16 + roomy(b), bend: 0.35, to: [-2.6, b.hipY + 6.6, 6.4 + b.belly * 0.8 + b.bust * 0.4], reach: chin, wrist: [0.3, 0] },
      { swing: 0.08, out: 0.16 + roomy(b), bend: 0.35, to: chinAt, reach: chin, elbow: [0.2, -1, 0.35], wrist: [0.4, 0] },
    ],
    gaze: [think * -0.4, watch * 0.7 - bones * scan * 0.4 + think * 0.5], breath: breathing * 0.4,
  };
};
