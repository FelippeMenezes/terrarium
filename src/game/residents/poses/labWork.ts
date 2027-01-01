import { BACK_WALL } from '../../../sim/aquarium/map.ts';
import { LAB, LAB_POSTS } from '../../../sim/furniture/index.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { HEAD, NECK, SPINE } from './body.ts';
import { turnTo } from './clinicWork.ts';
import { during, wave } from './curves.ts';
import { type Act, type Body, planted, roomy } from './pose.ts';
import { seen } from './storageWork.ts';
import { add } from './vectors.ts';
import { WORK_YAW } from './workYaw.ts';

// O laboratório: olhar o telão e pensar. Analisar o computador quântico e testar o raio estão em growthWork.ts.

/** Altura dos olhos, em unidades do mapa. */
const eyesOf = (b: Body) => (b.hipY + SPINE + NECK + HEAD) * CHARACTER_SCALE;
const { phone, console: panel } = LAB;
export const SCREEN_TURN = turnTo(LAB_POSTS.compute, WORK_YAW.compute, { x: phone.x, depth: BACK_WALL });
const PANEL_TURN = turnTo(LAB_POSTS.compute, WORK_YAW.compute, panel);
/** Uma fileira de teclas da calculadora. */
const KEYS = seen(LAB_POSTS.compute, WORK_YAW.compute, { x: panel.x, y: panel.height + 3, depth: panel.depth - panel.halfLong * 0.6 });

/** Olha para o telão, aperta umas teclas da calculadora, volta a olhar para ele e pensa, com a mão no queixo. Repete-se. */
export const compute: Act = (t, b) => {
  const typing = during(t, 0.26, 0.48, 0.06);
  const chin = during(t, 0.52, 0.97, 0.07);
  const lift = Math.atan2(phone.y - eyesOf(b), BACK_WALL - LAB_POSTS.compute.depth);
  const turn = SCREEN_TURN + (PANEL_TURN - SCREEN_TURN) * typing;
  const press = Math.max(0, wave(t * 14)) * typing;
  const breathing = wave(t * 3);
  return {
    hip: [0.4, b.hipY - 0.15, typing * 0.8], pelvis: [0.02 + typing * 0.1, turn * 0.1, 0.03],
    chest: [0.03 + typing * 0.26 + breathing * 0.012, turn * 0.35, -0.02],
    head: [typing * 0.42 - (1 - typing) * lift + wave(t * 8) * 0.03 * chin, turn, chin * 0.13],
    feet: [planted(b, 1, 0.3), planted(b, -1, 0.9, 0.36)],
    arms: [
      { swing: 0.1, out: 0.16 + roomy(b), bend: 0.35, to: [-2.4, b.hipY + 6.6, 6.4 + b.belly * 0.8 + b.bust * 0.4], reach: chin, wrist: [0.3, 0] },
      // A direita vai às teclas e, depois, ao queixo
      {
        swing: 0.1, out: 0.16 + roomy(b), bend: 0.35, reach: Math.max(typing, chin), elbow: [0.3, -1, 0.2], wrist: [0.35, 0],
        to: t < 0.5 ? add(KEYS, [-1.5 + wave(t * 7) * 1.4, 3.2 - press * 1.2, -3.4]) : [Math.sin(turn) * 5 - 1.4, b.hipY + SPINE + 2.4, 7.2 + b.bust * 0.3],
      },
    ],
    gaze: [0, 0.3 - typing * 0.7], breath: breathing * 0.4,
  };
};
