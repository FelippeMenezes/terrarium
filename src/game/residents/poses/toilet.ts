import { TOILET } from '../../../sim/furniture/index.ts';
import { smooth } from '../../../sim/math.ts';
import { HANDLE_FREE, handlePoint, slideAt, TOILET_KNOB } from '../../mechanisms/toiletDoor.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { ANKLE, SPINE, thighOf } from './body.ts';
import { TAU, wave } from './curves.ts';
import { type Act, type Body, type Foot, planted, type Pose, roomy } from './pose.ts';
import { add, between, type Vec3 } from './vectors.ts';

// O banheiro: correr a porta, sentar e tomar banho. As três últimas só aparecem como sombra.

const TOILET_HANDLE = TOILET_KNOB.height / CHARACTER_SCALE;
/** Corre a porta para a esquerda com a mão direita, até ela seguir no embalo. Está de costas para o vidro. */
export const slide: Act = (t, b) => {
  const { x, depth } = handlePoint(slideAt(t));
  // De costas, o lado direito dele é o direito do mapa: x negativo no corpo
  const at: Vec3 = [-x / CHARACTER_SCALE, TOILET_HANDLE, (depth - TOILET.front) / CHARACTER_SCALE - 1.5];
  const hold = smooth(t, 0, 0.25) * (1 - smooth(t, HANDLE_FREE, 0.95));
  return {
    hip: [0, b.hipY - 0.3, 0], pelvis: [0.02, 0, 0], chest: [0.08, at[0] * 0.02 * hold, 0], head: [0.05, at[0] * 0.03 * hold, 0],
    feet: [planted(b, 1, 0.8), planted(b, -1, -0.8, 0.3)],
    arms: [
      { swing: 0.05, out: 0.16 + roomy(b), bend: 0.3 },
      { swing: 0.05 + hold * 0.8, out: 0.16 + roomy(b), bend: 0.4, to: at, reach: hold, wrist: [0.2, 0] },
    ],
    gaze: [0, -0.1],
  };
};
/**
 * O assento, que não se vê, em unidades do Red: a altura, e quanto o quadril e os pés ficam atrás e à frente do meio da
 * garrafa.
 */
const BOWL = { height: TOILET.seat.height / CHARACTER_SCALE, back: -TOILET.seat.x / CHARACTER_SCALE, feet: 5 };
const bowlHip = (b: Body): Vec3 => [0, BOWL.height + b.hip * 0.72 + 0.2, BOWL.back];
/** Debruçado, com um cotovelo no joelho e o queixo na mão; a outra mão descansa na coxa. É o que faz a sombra se ler. */
const pondering = (
  b: Body,
  amount: number,
  nod: number,
  [, hipY, back]: Vec3,
): Pick<Pose, 'pelvis' | 'chest' | 'head' | 'arms'> => {
  const lean = amount * (0.52 + nod * 0.05);
  const shoulderY = hipY + SPINE * Math.cos(lean),
    chestZ = back + SPINE * Math.sin(lean);
  return {
    pelvis: [lean * 0.7, 0, 0],
    chest: [lean * 1.25, 0, 0],
    head: [amount * (0.3 + nod * 0.08), 0, 0],
    arms: [
      {
        swing: 0.1,
        out: 0.14 + roomy(b),
        bend: 0.3,
        to: [1.2, shoulderY + 4.4, chestZ + 9.4],
        reach: amount,
        elbow: [0.2, -1, 0.5],
      },
      {
        swing: 0.1,
        out: 0.14 + roomy(b),
        bend: 0.3,
        to: [-b.hip * 0.5, hipY + b.leg + 0.6, back + 9.5],
        reach: amount,
        elbow: [0.6, -0.6, -0.4],
      },
    ],
  };
};
/** Dois passinhos para a frente, e desce até o assento. De trás para a frente, levanta-se. */
export const squat: Act = (t, b) => {
  const down = smooth(t, 0.3, 0.8);
  const foot = (side: number, from: number): Foot => {
    const step = smooth(t, from, from + 0.2);
    return {
      ...planted(b, side, BOWL.feet * step),
      at: [side * (thighOf(b)[0] + 0.9), ANKLE + Math.sin(step * Math.PI) * 1.6, BOWL.feet * step],
    };
  };
  const hip = between([0, b.hipY - 0.3, 0], bowlHip(b), down);
  const lean = Math.sin(down * Math.PI) * 0.3;
  const upper = pondering(b, smooth(t, 0.55, 0.8), 0, hip);
  return {
    ...upper, hip, pelvis: add(upper.pelvis!, [lean * 0.5, 0, 0]), chest: add(upper.chest!, [lean, 0, 0]),
    feet: [foot(1, 0), foot(-1, 0.16)], smile: 0.4,
  };
};
/** Pensativo, com a cabeça que balança de leve e um pé que bate no chão. */
export const seated: Act = (t, b) => ({
  ...pondering(b, 1, 0.5 - 0.5 * Math.cos(t * TAU), bowlHip(b)), hip: bowlHip(b),
  feet: [planted(b, 1, BOWL.feet), { ...planted(b, -1, BOWL.feet), pitch: Math.max(0, wave(t * 2)) * 0.3 }], smile: 0.4,
});

/**
 * Banho, de pé: na primeira metade, esfrega o cabelo com as duas mãos, de cabeça baixa; na segunda, estica um braço e o
 * esfrega com a outra mão. São gestos que se leem na sombra, com a roupa que ele já veste.
 */
export const bathe: Act = (t, b) => {
  const arm = smooth(t, 0.44, 0.54) - smooth(t, 0.9, 1);
  const hair = 1 - arm;
  // Vai e vem inteiro no ciclo, para a volta não dar um tranco
  const rub = wave(t * 8), sway = wave(t);
  const lean = 0.06 + hair * 0.1;
  const hipY = b.hipY - 0.5;
  const chestY = hipY + SPINE * Math.cos(lean), chestZ = SPINE * Math.sin(lean);
  const scalp = (side: number): Vec3 => [
    side * (4.6 + rub * 0.4),
    chestY + 14.6 + rub * side * 0.7,
    chestZ + 3.4 + rub * side * 1.1,
  ];
  const stretched: Vec3 = [3.6, chestY + 1.6 + sway * 0.4, chestZ + 13.4];
  // Do ombro ao punho do outro braço
  const along = 0.55 + rub * 0.27;
  const rubbing: Vec3 = [2.2, chestY + 3.4, chestZ + 13.4 * along];
  return {
    hip: [sway * 0.4, hipY, 0],
    pelvis: [lean * 0.3, 0, sway * 0.03],
    chest: [lean, rub * 0.04, 0],
    head: [0.1 + hair * 0.22, arm * 0.15, rub * 0.04 * hair],
    feet: [planted(b, 1, 0.9), planted(b, -1, -0.9)],
    arms: [
      {
        swing: 0.6,
        out: 0.2 + roomy(b),
        bend: 0.6,
        to: between(scalp(1), stretched, arm),
        reach: 1,
        elbow: [0.5, -0.2, 0.8],
        wrist: [0.4 * hair, 0],
      },
      {
        swing: 0.6,
        out: 0.2 + roomy(b),
        bend: 0.6,
        to: between(scalp(-1), rubbing, arm),
        reach: 1,
        elbow: [0.7, -0.3, 0.6],
        wrist: [0.4, 0],
      },
    ],
    smile: 0.7,
  };
};
