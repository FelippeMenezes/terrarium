import { lerp, smooth } from '../../../sim/math.ts';
import { ANKLE, isHeavy, SPINE, thighOf } from './body.ts';
import { curve, during, loop, TAU, wave } from './curves.ts';
import { type Act, type Arm, type Body, type Foot, planted, type Pose, roomy } from './pose.ts';

// Sem sair do lugar: parado ou pendurado pelo cursor.

/** Para onde se olha, ao longo do ciclo: demora em um lado, volta e depois procura o outro. */
const GLANCE = [
  [0, 0],
  [0.1, 0],
  [0.17, 0.42],
  [0.32, 0.46],
  [0.4, 0.02],
  [0.57, -0.04],
  [0.64, -0.46],
  [0.8, -0.36],
  [0.88, 0],
  [1, 0],
] as const;
/** Braços cruzados na frente do peito. */
const folded = (b: Body): [Arm, Arm] => {
  const fold = (x: number, y: number, z: number, side: number): Arm => ({
    swing: 0.5,
    out: 0.3,
    bend: 1.8,
    to: [side * x, b.hipY + SPINE + y, z + b.belly * 0.6 + b.chest * 0.7],
    reach: 1,
    wrist: [0.3, 0],
  });
  return [fold(-3, -3.4, 4.6, 1), fold(-2.6, -4.8, 3.4, -1)];
};

/**
 * Parado, exausto: curvado, com as mãos nos joelhos, ofega. No meio do ciclo se endireita um pouco, enxuga a testa,
 * cambaleia e se curva outra vez.
 */
const catchBreath = (t: number, b: Body): Pose => {
  /** 1 em pé, quase reto; 0 debruçado. */
  const up = during(t, 0.44, 0.9, 0.09);
  const wipe = during(t, 0.55, 0.8, 0.06);
  // Ofega depressa debruçado e mais devagar em pé
  const panting = wave(t * 10);
  const sway = wave(t * 2) * up;
  const bow = lerp(0.82, 0.24, up);
  const stand = b.hipY - lerp(2.6, 0.4, up);
  const arm = (side: number): Arm => {
    const [x] = thighOf(b);
    const resting: Arm = {
      swing: 0.5, out: 0.2 + roomy(b), bend: 0.3, turn: 0.1, wrist: [0.3, 0], elbow: [1, 0, -0.4],
      // Um pouco acima do joelho, na frente da coxa
      to: [side * (x + 3.6), b.hipY * 0.57, 4.6 + b.leg * 0.5], reach: 1 - up,
    };
    if (side > 0 || wipe === 0) return resting;
    // Em pé, a mão direita passa na testa, de um lado para o outro
    return { ...resting, to: [-1.5 + wave(t * 8) * 2, stand + SPINE + 15.6, 9.6], reach: wipe, wrist: [0.2, 0] };
  };
  return {
    hip: [sway * 0.8, stand, lerp(-3.4, -0.4, up)],
    pelvis: [bow * 0.45, 0, sway * 0.05],
    chest: [bow + panting * 0.035, sway * 0.08, -sway * 0.05],
    head: [lerp(0.42, 0.2, up) - wipe * 0.2 + panting * 0.03, sway * 0.12, sway * 0.06],
    feet: [planted(b, 1, 0.6, 0.3), planted(b, -1, -0.4, 0.3)],
    arms: [arm(1), arm(-1)],
    gaze: [0, -0.3], breath: panting * 0.9, mouthOpen: 0.45 + panting * 0.2, eyeOpen: b.eye * (1 - wipe * 0.7),
  };
};

/**
 * Parado: o peso em uma perna, e no meio do ciclo ele passa para a outra. Respira, olha em volta (os
 * olhos chegam antes da cabeça, e a cabeça, antes dos ombros) e faz um gesto do seu jeito. O do corpo robusto bem
 * disposto é alisar a barriga.
 */
export const ride: Act = (t, b, name) => {
  if (name === 'exhausted') return catchBreath(t, b);
  /** 1 com o peso na perna esquerda; -1, na direita. */
  const weight = 1 - 2 * smooth(t, 0.42, 0.53) + 2 * smooth(t, 0.91, 1);
  const breathing = wave(t * 3);
  const glance = curve(GLANCE, t);
  const eyes = curve(GLANCE, loop(t + 0.015)) - glance;
  const stoop = name === 'tired' ? 0.17 : name === 'dissatisfied' ? 0.04 : 0;
  const hang = (side: number): Arm => ({
    // Do lado do quadril alto, o braço encosta no corpo e dobra um pouco mais.
    swing: 0.03 - stoop * 0.5 + breathing * 0.015, out: 0.14 + roomy(b) + breathing * 0.012,
    bend: 0.27 + side * weight * 0.07, turn: 0.25, wrist: [0.15, 0],
  });
  const arms: [Arm, Arm] = [hang(1), hang(-1)];
  let [yawn, tap] = [0, 0];
  if (name === 'dissatisfied') {
    arms.splice(0, 2, ...folded(b));
    // O pé livre bate no chão, impaciente.
    tap = during(t, 0.6, 0.86) * (0.5 - 0.5 * Math.cos((t - 0.6) * 24 * TAU));
  } else if (name === 'healthy' && !isHeavy(b)) {
    // Mão na cintura
    arms[1] = {
      ...arms[1],
      to: [-(b.hip + 1.5), b.hipY + 3.4, 0.6],
      reach: during(t, 0.1, 0.46),
      elbow: [1, 0.1, -0.5],
      wrist: [0.2, 0],
    };
  } else if (name === 'healthy') {
    // Alisa a barriga
    const rub = t * 12 * TAU;
    arms[1] = {
      ...arms[1],
      to: [-0.6 + Math.cos(rub) * 1.3, b.hipY + 5.4 + Math.sin(rub) * 0.9, b.waist * 0.74 + b.belly + 1.9],
      reach: during(t, 0.58, 0.88),
      wrist: [0.4, 0],
    };
  } else {
    // Boceja, com a mão na boca
    yawn = during(t, 0.6, 0.82, 0.08);
    arms[1] = { ...arms[1], to: [-4.4, b.hipY + SPINE + 6, 7.8], reach: yawn, wrist: [0.25, 0] };
  }
  const foot = (side: number): Foot => {
    // A perna sem peso descansa um pouco à frente, com a ponta mais aberta.
    const free = side > 0 ? 0 : 1;
    return { ...planted(b, side, free ? 1.4 : -0.5, free ? 0.38 : 0.2), pitch: free * tap * 0.32 };
  };
  return {
    hip: [weight * 0.95, b.hipY - 0.12 - (1 - weight * weight) * 0.25, 0],
    pelvis: [0.02, weight * 0.05, weight * 0.08],
    chest: [stoop - yawn * 0.12 + breathing * 0.012, glance * 0.2 - weight * 0.03, -weight * 0.07],
    head: [stoop * 0.5 - 0.03 - yawn * 0.14, glance, weight * 0.02 - glance * 0.05],
    feet: [foot(1), foot(-1)],
    arms,
    gaze: [Math.max(-1, Math.min(1, glance * 0.8 + eyes * 5)), 0.04],
    breath: breathing * 0.45,
    mouthOpen: yawn * 0.9, eyeOpen: yawn > 0 ? b.eye * (1 - yawn * 0.85) : undefined,
  };
};

/** Seguro pelo alto, na ponta do cursor: ombros encolhidos, braços abertos e as pernas soltas, que balançam. */
export const dangle: Act = (t, b) => {
  const leg = (side: number): Foot => {
    const kick = wave(t + (side > 0 ? 0 : 0.5));
    return {
      at: [side * (thighOf(b)[0] + 1.1), ANKLE + 1.6 + Math.max(0, kick) * 1.4, -1.5 + kick * 3.2],
      pitch: -0.75 - kick * 0.15,
      out: 0.25,
    };
  };
  const arm = (side: number): Arm => ({
    swing: 0.2 + wave(t + side * 0.2) * 0.12,
    out: 0.75 + roomy(b) + wave(t * 2 + side * 0.1) * 0.05,
    bend: 0.75,
    turn: 0.1,
    wrist: [0.25, 0],
  });
  return {
    hip: [0, b.hipY, 0],
    pelvis: [-0.08, wave(t) * 0.06, 0], chest: [0.08, -wave(t) * 0.05, 0], head: [0.2, wave(t) * 0.08, 0],
    feet: [leg(1), leg(-1)], arms: [arm(1), arm(-1)],
  };
};
