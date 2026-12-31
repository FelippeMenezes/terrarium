import { DINER } from '../../../sim/furniture/index.ts';
import { lerp, smooth } from '../../../sim/math.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { ANKLE, thighOf } from './body.ts';
import { holding } from './cooking.ts';
import { TAU } from './curves.ts';
import type { Act, Body, Foot } from './pose.ts';
import { type Vec3 } from './vectors.ts';

// À mesa da cozinha: sentar e comer.

/** Altura da cadeira de rolha e quanto o quadril fica atrás dos pés, em unidades do Red. */
const STOOL = DINER.stool.height / CHARACTER_SCALE;
const BEHIND = DINER.stool.ahead / CHARACTER_SCALE;
const seatHip = (b: Body) => STOOL + b.hip * 0.72 + 0.2;
/** À mesa, os pés não saem do lugar: o corpo é que vai para trás, até a cadeira. Assim ninguém dá um salto ao se sentar. */
const tableFoot = (b: Body, side: number): Foot => ({
  at: [side * (thighOf(b)[0] + 0.8), ANKLE, side * 0.9],
  pitch: 0,
  out: 0.15,
});
const TABLE_KNEES: [Vec3, Vec3] = [[0.15, 1, 0.7], [-0.15, 1, 0.7]];
/** As mãos com a comida, com o quadril em `hip`. */
const seatedArm = (b: Body, side: number, up: number, front: number, hip: Vec3) => holding(b, side, up, front + hip[2], hip[1]);

/** De em pé, com a comida nas mãos, até sentado: debruça, desce e se endireita. */
export const sit: Act = (t, b) => {
  // Termina antes do fim: a última foto do modo de imagens é a de t = 0,8
  const down = smooth(t, 0.08, 0.8);
  const lean = Math.sin(down * Math.PI);
  const hip: Vec3 = [0, lerp(b.hipY - 0.3, seatHip(b), down), -BEHIND * smooth(t, 0, 0.7)];
  const arm = (side: number) => seatedArm(b, side, lerp(-2.5, -1.2, down), lerp(9.2, 9.4, down) + lean * 3, hip);
  return {
    hip, pelvis: [lean * 0.2 - down * 0.04, 0, 0], chest: [lean * 0.42 + down * 0.06, 0, 0], head: [0.1 - lean * 0.1, 0, 0],
    feet: [tableFoot(b, 1), tableFoot(b, -1)], knees: TABLE_KNEES,
    arms: [arm(1), arm(-1)], food: true, smile: 1, gaze: [0, -0.35],
  };
};
/** Sentado: leva à boca com as duas mãos, morde, abaixa e mastiga. */
export const eat: Act = (t, b) => {
  const raise = smooth(t, 0.04, 0.24) * (1 - smooth(t, 0.4, 0.58));
  const bite = smooth(t, 0.2, 0.28) * (1 - smooth(t, 0.33, 0.38));
  const chewing = smooth(t, 0.4, 0.46) * (1 - smooth(t, 0.92, 1));
  const chew = chewing * Math.abs(Math.sin(t * 3.5 * TAU));
  const hip: Vec3 = [0, seatHip(b), -BEHIND];
  const arm = (side: number) => seatedArm(b, side, lerp(-1.2, 6.4, raise), lerp(9.4, 9.8, raise), hip);
  return {
    hip,
    pelvis: [-0.04, 0, 0], chest: [0.06 + bite * 0.08, 0, 0],
    head: [0.1 - raise * 0.08 + bite * 0.14 - chew * 0.04, 0, chew * 0.03],
    feet: [tableFoot(b, 1), tableFoot(b, -1)], knees: TABLE_KNEES,
    arms: [arm(1), arm(-1)],
    food: true,
    mouthOpen: Math.max(smooth(t, 0.14, 0.24) * (1 - smooth(t, 0.29, 0.34)), chew * 0.22),
    eyeOpen: chewing > 0.5 ? 0.1 : undefined, smile: 1, gaze: [0, -0.35 + raise * 0.2],
  };
};
