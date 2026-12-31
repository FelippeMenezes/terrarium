import { lerp, smooth } from '../../../sim/math.ts';
import type { Mood } from '../../../sim/residents/mood.ts';
import { STANCE, STEP_REACH } from '../characters.ts';
import { ANKLE, isHeavy, legOf, thighOf } from './body.ts';
import { curve, loop, TAU } from './curves.ts';
import { type Act, type Arm, type Body, type Foot, roomy } from './pose.ts';

// A caminhada: o pé toca com o calcanhar, assenta e sai pela ponta. No chão, ele recua na velocidade do corpo, e por isso
// não patina (há um teste).

/** O jeito de cada um: braços, cadência do tronco, postura e queixo. */
const GAIT: Record<Mood, { arms: number; sway: number; stoop: number; chin: number; lift: number }> = {
  healthy: { arms: 1.15, sway: 1.1, stoop: 0, chin: -0.05, lift: 1.1 },
  tired: { arms: 0.55, sway: 0.9, stoop: 0.16, chin: 0.14, lift: 0.65 },
  exhausted: { arms: 0.35, sway: 1.75, stoop: 0.34, chin: 0.3, lift: 0.4 },
  dissatisfied: { arms: 0.9, sway: 0.7, stoop: 0.09, chin: 0.1, lift: 1 },
};
/**
 * O que o corpo robusto muda em qualquer jeito: balança mais, joga o tronco para trás, para equilibrar a barriga, e ergue
 * menos os pés. `arms`, `sway` e `lift` multiplicam; os outros somam.
 */
const HEAVY = { arms: 0.7, sway: 1.23, stoop: -0.05, chin: 0.05, lift: 0.82 };
/** O jeito de andar, já com o do corpo. */
function gaitOf(name: Mood, b: Body) {
  const { arms, sway, stoop, chin, lift } = GAIT[name];
  if (!isHeavy(b)) return GAIT[name];
  return {
    arms: arms * HEAVY.arms, sway: sway * HEAVY.sway, stoop: stoop + HEAVY.stoop, chin: chin + HEAVY.chin, lift: lift * HEAVY.lift,
  };
}
/** Do tornozelo ao calcanhar e à bola do pé: é sobre eles que a sola rola. */
const HEEL = -2.6;
const BALL = 3.8;
/** Até onde os dedos dobram. Com o calcanhar no ar, eles continuam chatos no chão, como em um pé de verdade. */
const TOE_BEND = 1;
/** Dedos de um pé com a sola em `pitch`. `grounded`: 1 no chão, 0 no ar, onde eles relaxam. */
export const toesOf = (pitch: number, grounded: number) => Math.min(TOE_BEND, Math.max(0, -pitch)) * grounded;

// As curvas abaixo são as de uma pessoa andando. Fase 0: o calcanhar toca o chão.
/** Ângulo do pé: toca com o calcanhar, assenta, ergue o calcanhar e sai pela ponta. */
const FOOT_PITCH = [[0, 0.36], [0.09, 0], [0.36, 0], [0.5, -0.36], [0.6, -0.85], [0.72, -0.62], [0.88, 0.26], [1, 0.36]] as const;
/** Joelho da perna de apoio: cede ao receber o peso e estica ao passar por cima do pé. */
const KNEE = [[0, 0.2], [0.12, 0.42], [0.3, 0.24], [0.44, 0.36], [0.6, 0.8]] as const;

/** Tornozelo de um pé que apoia em `ground` com a sola em `pitch`. */
export function rolling(ground: number, pitch: number): [z: number, y: number] {
  const pivot = pitch > 0 ? HEEL : BALL;
  const [cos, sin] = [Math.cos(pitch), Math.sin(pitch)];
  return [ground + pivot - pivot * cos - ANKLE * sin, ANKLE * cos - pivot * sin];
}

/** Um pé ao longo do ciclo. No chão, recua na velocidade em que o corpo avança: não patina. */
export interface Tread { z: number; y: number; pitch: number; toes: number }
/** O caminho de um pé em um passo. `phase`: ponto do ciclo dele; os dois pés estão meio ciclo afastados. */
export function step(phase: number, lift: number): Tread {
  const p = loop(phase);
  const pitch = curve(FOOT_PITCH, p);
  if (p <= STANCE) {
    const [z, y] = rolling(STEP_REACH * (1 - (2 * p) / STANCE), pitch);
    return { z, y, pitch, toes: toesOf(pitch, 1) };
  }
  const s = (p - STANCE) / (1 - STANCE);
  const from = rolling(-STEP_REACH, curve(FOOT_PITCH, STANCE));
  const to = rolling(STEP_REACH, FOOT_PITCH[0][1]);
  // Sai e chega na velocidade do chão; no meio, vai rápido e passa rente.
  const back = (-2 * STEP_REACH / STANCE) * (1 - STANCE);
  const [s2, s3] = [s * s, s * s * s];
  const z =
    (2 * s3 - 3 * s2 + 1) * from[0] +
    (s3 - 2 * s2 + s) * back * 0.6 +
    (3 * s2 - 2 * s3) * to[0] +
    (s3 - s2) * back * 0.35;
  const y = lerp(from[1], to[1], smooth(s, 0, 0.8)) + Math.sin(Math.PI * s ** 0.75) * 1.5 * lift;
  return { z, y, pitch, toes: toesOf(pitch, 1 - smooth(s, 0, 0.3)) };
}

/** Andar. */
export const walk: Act = (t, b, name) => {
  const gait = gaitOf(name, b);
  const feet = [step(t, gait.lift), step(t + 0.5, gait.lift)] as const;
  const [thighX] = thighOf(b);
  // Os pés pisam quase em linha, mais perto do que a largura da bacia.
  const line = thighX * 0.62 + 0.5;
  /** Quanto do peso está em cada perna: passa de uma para a outra com os dois pés no chão. */
  const load = (phase: number) => {
    const p = loop(phase);
    return p > 0.62 ? 0 : smooth(p, -0.03, 0.11) * (1 - smooth(p, 0.49, 0.62));
  };
  const loads = [load(t), load(t + 0.5)] as const;
  // A altura do quadril sai da perna de apoio: é o corpo que passa por cima dela, como um pêndulo.
  const heights = feet.map((foot, i) => {
    const length = legOf(b) * Math.cos(curve(KNEE, Math.min(STANCE, loop(t + i * 0.5))) / 2);
    return foot.y + Math.sqrt(length ** 2 - Math.min(length * 0.8, Math.abs(foot.z)) ** 2) + 1;
  }) as [number, number];
  const height = (heights[0] * loads[0] + heights[1] * loads[1]) / (loads[0] + loads[1]);
  const weight = loads[0] - loads[1];
  // O esquerdo está à frente em t = 0. Os braços vão ao contrário das pernas, e o antebraço atrasa.
  const ahead = Math.cos(t * TAU);
  const list = weight * (b.bust > 0 ? 0.085 : 0.055) * gait.sway;
  const arm = (side: number): Arm => {
    const swing = -side * Math.cos((t - 0.03) * TAU);
    const late = -side * Math.cos((t - 0.09) * TAU);
    return {
      // O braço é um pêndulo solto: vai mais para trás que para a frente, e o cotovelo quase não dobra.
      swing: (swing * 0.4 - 0.04) * gait.arms, out: 0.13 + roomy(b),
      bend: 0.2 + (0.16 + 0.17 * late) * gait.arms, turn: 0.22,
      wrist: [0.12, -late * 0.2],
    };
  };
  const settle = Math.cos((t - 0.1) * 2 * TAU);
  return {
    hip: [weight * 0.75 * gait.sway, height, 0],
    // A bacia gira com a perna da frente e cai para o lado sem apoio. Os ombros desfazem o giro.
    pelvis: [0.04, -ahead * 0.13, list],
    chest: [0.05 + gait.stoop + settle * 0.02, ahead * 0.19, -list * 0.7],
    head: [gait.chin + 0.02 - settle * 0.02, ahead * 0.02, -list * 0.2],
    feet: feet.map(({ z, y, pitch, toes }, i) => ({ at: [(i ? -1 : 1) * line, y, z], pitch, toes, out: 0.1 })) as [Foot, Foot],
    arms: [arm(1), arm(-1)],
    // Exausto, anda de boca aberta, ofegante
    ...(name === 'exhausted' ? { mouthOpen: 0.25 + 0.15 * settle, breath: settle * 0.7 } : {}),
  };
};
