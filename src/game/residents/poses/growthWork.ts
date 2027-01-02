import { LAB, LAB_POSTS } from '../../../sim/furniture/index.ts';
import { lerp, smooth } from '../../../sim/math.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { HEAD, NECK, SPINE, thighOf } from './body.ts';
import { turnTo } from './clinicWork.ts';
import { during, wave } from './curves.ts';
import { type Act, type Arm, type Body, planted, type Pose, roomy } from './pose.ts';
import { add, between, type Vec3 } from './vectors.ts';
import { WORK_YAW } from './workYaw.ts';

// O laboratório, a pesquisa do crescimento: analisar o computador quântico e, na frente do canhão, pôr os óculos, levar o
// choque do raio e se recuperar. Entre os dois, o Red pensa diante do telão (`compute`, em labWork.ts).

const { quantum } = LAB;
const QUANTUM_TURN = turnTo(LAB_POSTS.quantum, WORK_YAW.examine, quantum);
const AWAY = Math.hypot(quantum.x - LAB_POSTS.quantum.x, quantum.depth - LAB_POSTS.quantum.depth);
/** Quanto se ergue o rosto para olhar esta altura do computador. */
const liftTo = (y: number, b: Body) => Math.atan2(y - (b.hipY + SPINE + NECK + HEAD) * CHARACTER_SCALE, AWAY);

/** Olha o computador quântico do alto até a ponta, chega perto, aponta para uma das moedas e pensa, com a mão no queixo. */
export const examine: Act = (t, b) => {
  const look = smooth(t, 0, 0.1) * (1 - smooth(t, 0.92, 1));
  // Do alto para baixo, e de volta para o meio
  const height = lerp(lerp(quantum.top - 8, 74, smooth(t, 0.14, 0.44)), 122, smooth(t, 0.48, 0.58));
  const lift = Math.max(-0.5, Math.min(0.85, liftTo(height, b))) * look;
  const point = during(t, 0.5, 0.7, 0.07);
  const chin = during(t, 0.7, 0.97, 0.07);
  const hip = during(t, 0.06, 0.97, 0.06);
  const near = during(t, 0.2, 0.7, 0.1);
  const breathing = wave(t * 2);
  return {
    hip: [0.4, b.hipY - 0.2, near * 0.8], pelvis: [0.02 + near * 0.06, QUANTUM_TURN * 0.1, 0.03],
    chest: [0.03 + near * 0.1 - lift * 0.18 + breathing * 0.012, QUANTUM_TURN * 0.3 * look, -0.02],
    head: [-lift * 0.85 + wave(t * 9) * 0.035 * chin, QUANTUM_TURN * look, chin * 0.13],
    feet: [planted(b, 1, 1), planted(b, -1, -0.8, 0.34)],
    arms: [
      { swing: 0, out: 0.2 + roomy(b), bend: 0.4, to: [b.hip + 1.5, b.hipY + 3.2, 0.4], reach: hip, elbow: [1, 0.1, -0.5], wrist: [0.2, 0] },
      {
        swing: 0.1, out: 0.18 + roomy(b), bend: 0.35, reach: Math.max(point, chin), elbow: [0.3, -1, 0.2], wrist: [0.25, 0],
        to: between([-3.4, b.hipY + SPINE + 7 + wave(t * 10) * 0.8, 13], [-1.4, b.hipY + SPINE + 2.4, 7.2 + b.bust * 0.3], smooth(t, 0.66, 0.74)),
      },
    ],
    gaze: [0, lift * 0.7], breath: breathing * 0.4,
  };
};

/** Do meio da cabeça até o meio dos óculos, e do meio deles até cada mão. */
export const LENSES: Vec3 = [0, 0.2, 5.2];
const HOLD = 6.2;

/** À espera do choque: pernas firmes, punhos fechados ao lado do corpo. `amount`: 0 = à vontade. */
const braced = (b: Body, amount: number): Pick<Pose, 'hip' | 'pelvis' | 'chest' | 'feet'> & { arm: Arm } => ({
  hip: [0, b.hipY - 0.2 - amount * 0.5, 0],
  pelvis: [0.02, 0, 0], chest: [0.03 - amount * 0.1, 0, 0],
  feet: [planted(b, 1, 0, 0.22 + amount * 0.12), planted(b, -1, 0, 0.22 + amount * 0.12)],
  arm: { swing: 0.05 + amount * 0.08, out: 0.16 + roomy(b) + amount * 0.14, bend: 0.3 + amount * 0.3, turn: 0.2 },
});

/** Tira os óculos do bolso, põe no rosto e se firma. De trás para a frente, tira e guarda. */
export const goggles: Act = (t, b) => {
  const reach = smooth(t, 0, 0.14) * (1 - smooth(t, 0.74, 0.96));
  const worn = smooth(t, 0.24, 0.66);
  const brace = smooth(t, 0.74, 1);
  const { arm, ...stance } = braced(b, brace);
  const front = 3.4 + b.belly * 0.8 + b.bust * 0.5;
  const at: Vec3 = between([0, b.hipY + 7.5, front], [0, b.hipY + SPINE + NECK + HEAD - 0.1, 0.9], worn);
  const hand = (side: number): Arm => ({
    ...arm, reach, elbow: [0.8, -0.8, -0.1], wrist: [0.3, 0], to: add(at, [side * HOLD, LENSES[1], LENSES[2] - 1.6]),
  });
  return {
    ...stance,
    // Baixa o rosto para olhá-los, e o ergue com eles
    head: [during(t, 0.04, 0.5, 0.14) * 0.34 - brace * 0.06, 0, 0],
    arms: [hand(1), hand(-1)],
    goggles: t > 0.1 ? { at, worn } : undefined,
    gaze: [0, -0.5 * during(t, 0.04, 0.5, 0.1)], eyeOpen: b.eye * (1 - during(t, 0.5, 0.74, 0.08) * 0.8),
  };
};

/** Com os óculos no rosto. */
export const WORN = { at: [0, 0, 0] as Vec3, worn: 1 };

/** O choque: o corpo todo duro e tremendo, braços abertos, cabeça para trás. Repete-se várias vezes por segundo. */
export const shock: Act = (t, b) => {
  // Três tremores ao mesmo tempo, em ritmos diferentes, para não parecer um balanço
  const [slow, fast, buzz] = [wave(t), wave(t * 2 + 0.2), wave(t * 3 + 0.55)];
  const arm = (side: number): Arm => ({
    swing: 0.35 + fast * 0.14 * side, out: 0.85 + roomy(b) + slow * 0.12 + buzz * 0.08, bend: 0.95 + buzz * 0.2 * side, turn: -0.2,
    wrist: [-0.35 + buzz * 0.25, fast * 0.2],
  });
  return {
    hip: [slow * 0.45 + buzz * 0.25, b.hipY - 1 + fast * 0.28, -0.7],
    pelvis: [0.1, buzz * 0.05, slow * 0.04],
    chest: [-0.2 + fast * 0.05, slow * 0.1, buzz * 0.06],
    head: [-0.16 + buzz * 0.08, fast * 0.13, slow * 0.1],
    feet: [planted(b, 1, 0.5, 0.34), planted(b, -1, -0.5, 0.34)],
    knees: [[0.3 + buzz * 0.14, 0, 1], [-0.3 + buzz * 0.14, 0, 1]],
    arms: [arm(1), arm(-1)],
    goggles: WORN, mouthOpen: 0.85 + fast * 0.15, smile: -0.4,
  };
};

/** Cai para a frente, com as mãos nos joelhos, ofega, sacode a cabeça e se endireita. Acaba como `goggles` acaba: eles saem depois. */
export const recover: Act = (t, b) => {
  const bow = smooth(t, 0, 0.2) * (1 - smooth(t, 0.66, 0.9));
  const shake = during(t, 0.58, 0.84, 0.08);
  const shiver = wave(t * 26) * (1 - smooth(t, 0.1, 0.42));
  const panting = wave(t * 5) * bow;
  const { arm, ...stance } = braced(b, smooth(t, 0.8, 1));
  const [x] = thighOf(b);
  const hand = (side: number): Arm => ({
    ...arm, reach: bow, elbow: [1, 0, -0.4], wrist: [0.3, 0], to: [side * (x + 3.6), b.hipY * 0.57, 4.6 + b.leg * 0.5],
  });
  return {
    hip: [shiver * 0.25, stance.hip[1] - bow * 2.2, -bow * 3.4],
    pelvis: [0.02 + bow * 0.34, 0, 0], chest: [stance.chest![0] + bow * 0.76 + panting * 0.05, shiver * 0.04, 0],
    head: [bow * 0.3 - smooth(t, 0.8, 1) * 0.06 + panting * 0.04, shake * wave(t * 13) * 0.34, shiver * 0.05],
    feet: stance.feet, arms: [hand(1), hand(-1)],
    goggles: WORN, mouthOpen: bow * (0.5 + panting * 0.25), breath: panting * 0.9,
  };
};
