import { BACK_WALL } from '../../../sim/aquarium/map.ts';
import { LAB, LAB_POSTS } from '../../../sim/furniture/index.ts';
import { clamp, smooth } from '../../../sim/math.ts';
import { flightAt, punchAt, ROBOT_FACE } from '../../mechanisms/labMachines.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { HEAD, NECK, SPINE } from './body.ts';
import { turnTo } from './clinicWork.ts';
import { during, wave } from './curves.ts';
import { type Act, type Arm, type Body, planted, roomy } from './pose.ts';
import { seen } from './storageWork.ts';
import { add, between, rotX, scale, unit, sub, type Vec3 } from './vectors.ts';
import { WORK_YAW } from './workYaw.ts';

// O laboratório: dar um soco no robô, que se esquiva; olhar o telão e pensar; e pilotar o drone com um controle remoto.

/** Onde o soco passa, visto por quem luta. */
export const PUNCH_AT: Vec3 = seen(LAB_POSTS.spar, WORK_YAW.spar, ROBOT_FACE);
/** Do punho até os nós dos dedos. */
const KNUCKLES = 2.4;

/** Ergue a guarda, gingando, e solta um direto de direita. O robô sai da frente, e o Red fica olhando, sem entender. */
export const spar: Act = (t, b) => {
  const guard = smooth(t, 0.05, 0.17) * (1 - smooth(t, 0.84, 0.97));
  const wind = smooth(t, 0.27, 0.38) * (1 - smooth(t, 0.42, 0.48));
  const hit = punchAt(t);
  const missed = smooth(t, 0.52, 0.6) * (1 - smooth(t, 0.8, 0.9));
  const bounce = wave(t * 11) * 0.45 * guard * (1 - hit) * (1 - missed);
  const twist = hit * 0.75 - wind * 0.4 - guard * (1 - hit) * 0.2;
  const chin = b.hipY + SPINE + 3.4;
  const front = 7.6 + b.bust * 0.4 + b.belly * 0.3;
  const target = sub(PUNCH_AT, scale(unit(sub(PUNCH_AT, [-b.chest * 0.6, b.hipY + SPINE + 2, 5])), KNUCKLES));
  const fist = (side: number, to: Vec3): Arm => ({
    swing: 0.12, out: 0.18 + roomy(b), bend: 0.35, to, reach: guard, elbow: [0.35, -1, -0.1], wrist: [0.45, 0.1 * side],
  });
  return {
    hip: [0, b.hipY - 0.3 - guard * 0.9 + bounce, hit * 3.6 - wind * 1.2],
    pelvis: [0.04 + guard * 0.05 + hit * 0.12, twist * 0.5, 0],
    chest: [0.05 + guard * 0.1 + hit * 0.2, twist, 0],
    head: [0.04 + guard * 0.06 - hit * 0.12, missed * 0.22 * wave(t * 5), missed * 0.12],
    feet: [planted(b, 1, guard * 3.4, 0.1), { ...planted(b, -1, -guard * 3.4, 0.5), toes: 0 }],
    arms: [fist(1, [2.8, chin, front + 0.8]), fist(-1, between([-2.8, chin - 0.6 - wind, front - wind * 2.5], target, hit))],
    gaze: [0, 0.1 - missed * 0.5], mouthOpen: missed * 0.6, breath: guard * 0.4,
  };
};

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

const DRONE_TURN = turnTo(LAB_POSTS.fly, WORK_YAW.fly, LAB.drone);
/** Quanto se ergue o rosto para olhar o drone, em radianos: negativo = para baixo. */
export const droneLift = (t: number, b: Body): number =>
  Math.atan2(flightAt(t) + 9 - eyesOf(b), Math.hypot(LAB.drone.x - LAB_POSTS.fly.x, LAB.drone.depth - LAB_POSTS.fly.depth));

/** Segura o controle com as duas mãos, mexe nas alavancas e segue o drone com os olhos. */
export const fly: Act = (t, b) => {
  const hold = smooth(t, 0, 0.07) * (1 - smooth(t, 0.93, 1));
  const lift = droneLift(t, b) * hold;
  const steer = wave(t * 9) * 0.5 * during(t, 0.12, 0.9);
  const at: Vec3 = [0, b.hipY + 8.6, 9.4 + b.belly * 0.8 + b.bust * 0.5];
  const hand = (side: number): Arm => ({
    swing: 0.1, out: 0.18 + roomy(b), bend: 0.4, reach: hold, elbow: [0.6, -1, -0.2], wrist: [0.3, 0],
    to: add(at, [side * 5.6, -0.6 + side * steer * 0.5, -1.4]),
  });
  return {
    hip: [0, b.hipY - 0.2, 0], pelvis: [0.02, 0, 0.02],
    chest: [0.03 - Math.max(0, lift) * 0.22, DRONE_TURN * 0.3 * hold, 0],
    head: [clamp(-lift * 0.85, -0.8, 0.6), DRONE_TURN * 0.9 * hold, steer * 0.06],
    feet: [planted(b, 1, 0.8), planted(b, -1, -0.8, 0.34)],
    arms: [hand(1), hand(-1)],
    // Aparece já nas mãos, e some quando elas descem
    remote: t > 0.05 && t < 0.95 ? { at, turn: rotX(0.45) } : undefined,
    gaze: [0, clamp(lift, -0.5, 0.6)], smile: 1.1, breath: wave(t * 3) * 0.3,
  };
};
