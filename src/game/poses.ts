// Corpo e atuação dos Reds. Espaço do corpo: x = lado (+x é o esquerdo do Red), y = altura,
// z = frente. O chão fica em y = 0. Ângulos em radianos.
//
// Cada animação descreve o tronco por giros, os pés pelo lugar em que pisam e os braços por giros ou
// pelo lugar que a mão alcança. Joelhos e cotovelos são calculados, e por isso pé e mão não escorregam.

import type { HairStyle, Personality } from '../sim/types.ts';
import type { Build, Gender } from '../sim/wardrobe.ts';
import { CHANGE, changingDepth } from '../sim/changing.ts';
import { BUNK, CLOSET, DINER, FOUNTAIN, FOUNTAIN_POST, KITCHEN, KITCHEN_POSTS, STATION, TOILET, WATER_POSTS } from '../sim/furniture.ts';
import { CM } from '../sim/map.ts';
import {
  CHARACTER_SCALE, CLIPS, DRINK_JET, lieFall, lieRoll, lieSeat, lieSwing, RUN_REACH, RUN_STANCE, RUNG, smooth, STANCE, STEP_REACH, VALVE_RELEASE, VALVE_SWEEP, valvePull,
  type Clip,
} from './characters.ts';
import { jumpSpin, knobPoint, LET_GO } from './closetVisit.ts';
import { HANDLE_FREE, handlePoint, slideAt, TOILET_KNOB } from './toiletDoor.ts';

export type Vec3 = [number, number, number];
export type Mat3 = [Vec3, Vec3, Vec3];

/** Medidas do corpo. Larguras são metade da largura total. */
export interface Figure {
  hipY: number; chest: number; waist: number; hip: number;
  belly: number; bust: number; arm: number; leg: number; neck: number;
  /** Quanto os músculos aparecem no relevo, de 0 a 1. */
  tone: number;
}
/** O que a personalidade muda no rosto. */
export interface Face {
  jaw: number; browY: number; browTilt: number; smile: number; eye: number;
}

export type FigureId = `${Gender}-${Build}`;
export const figureOf = ({ gender, build }: { gender: Gender; build: Build }): FigureId => `${gender}-${build}`;

/**
 * Os corpos: umas 5 cabeças de altura, pernas compridas, mãos e pés grandes, como um boneco de
 * brinquedo. As skins usam um molde comum aos 6; mudar uma medida pede "npm run bake:models".
 */
export const FIGURES: Record<FigureId, Figure> = {
  'male-athletic': { hipY: 28.5, chest: 6.2, waist: 4.7, hip: 4.9, belly: 0, bust: 0, arm: 1.85, leg: 2.65, neck: 2, tone: 1 },
  'male-slim': { hipY: 28.5, chest: 4.9, waist: 4.3, hip: 4.5, belly: 0, bust: 0, arm: 1.45, leg: 2.2, neck: 1.65, tone: 0.55 },
  'male-heavy': { hipY: 28, chest: 6.5, waist: 7, hip: 6.7, belly: 2.6, bust: 0, arm: 2.2, leg: 3.2, neck: 2.2, tone: 0.25 },
  'female-athletic': { hipY: 28.5, chest: 5, waist: 4, hip: 5.4, belly: 0, bust: 0.8, arm: 1.5, leg: 2.55, neck: 1.55, tone: 0.75 },
  'female-slim': { hipY: 28.5, chest: 4.3, waist: 3.5, hip: 4.7, belly: 0, bust: 0.5, arm: 1.25, leg: 2.1, neck: 1.45, tone: 0.4 },
  'female-heavy': { hipY: 28, chest: 5.9, waist: 6.2, hip: 7, belly: 1.8, bust: 1.1, arm: 2, leg: 3.2, neck: 1.9, tone: 0.2 },
};
export const FIGURE_IDS = Object.keys(FIGURES) as FigureId[];

/** O rosto e a postura dizem a personalidade; o corpo, não. */
export const FACES: Record<Personality, Face> = {
  glutton: { jaw: 0.9, browY: 4, browTilt: -0.25, smile: 1, eye: 1 },
  lazy: { jaw: 0, browY: 3.6, browTilt: -0.8, smile: 0.25, eye: 0.6 },
  social: { jaw: -0.3, browY: 4.2, browTilt: -0.15, smile: 1.2, eye: 1 },
  grumpy: { jaw: 0.7, browY: 3.1, browTilt: 1, smile: -0.9, eye: 0.85 },
};

export const HAIRS: Record<HairStyle, number> = { short: 0, long: 1, curly: 2, bun: 3 };

/** Do quadril ao peito, do peito ao pescoço e do pescoço ao meio da cabeça. */
export const SPINE = 12.5;
export const NECK = 5.6;
export const HEAD = 6.1;
/** O rosto é modelado em uma régua própria, com uns 10 de raio. */
export const HEAD_SCALE = 0.54;
/**
 * Beirada da touca, na régua do rosto: um plano mais alto na testa que na nuca (altura no meio da
 * cabeça e inclinação). O modelo e o shader, que amassa o cabelo embaixo dela, leem o mesmo.
 */
export const CAP_LINE = { height: 4.5, slope: 0.26 };
/** Braço e antebraço têm este comprimento, cada um. */
export const ARM = 8;
/** Altura do tornozelo, com o pé no chão. */
export const ANKLE = 3.6;
/** Do ombro ao meio do corpo, e do peito para cima. */
export const shoulderOf = (b: Figure): Vec3 => [b.chest * 0.92, 1.9, 0];
/** Onde a clavícula nasce, do meio do corpo e do peito para cima: é em volta daqui que o ombro sobe. */
export const collarOf = (b: Figure): Vec3 => [b.chest * 0.14, 2.6, 0.6];
/** Onde os dedos do pé dobram, a partir do tornozelo, na régua do pé. */
export const TOE_JOINT: Vec3 = [0, 0.8 - ANKLE, 3.8];
/** Tamanho do pé e do calçado, na régua em que são modelados. */
export const footSize = (b: Figure) => 0.72 + b.leg * 0.1;
/** Alturas em que a coluna dobra, em partes da distância do quadril ao peito. */
export const SPINE_BENDS = [0.3, 0.6] as const;
/** Onde a perna nasce, a partir do quadril. */
export const thighOf = (b: Figure): Vec3 => [b.hip * 0.5, -1, 0];
/** Da coxa ao tornozelo, com a perna esticada. */
export const legOf = (b: Figure) => b.hipY - 1 - ANKLE + 0.25;

// ---------- Contas ----------

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (v: Vec3): Vec3 => scale(v, 1 / (Math.hypot(...v) || 1));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: Vec3, b: Vec3, t: number): Vec3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** Positivo: inclina para a frente. */
const rotX = (a: number): Mat3 => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
/** Positivo: vira para +x. */
const rotY = (a: number): Mat3 => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
/** Positivo: tomba para -x. */
const rotZ = (a: number): Mat3 => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
export function mul(a: Mat3, b: Mat3): Mat3 {
  const row = (r: Vec3): Vec3 => [
    r[0] * b[0][0] + r[1] * b[1][0] + r[2] * b[2][0],
    r[0] * b[0][1] + r[1] * b[1][1] + r[2] * b[2][1],
    r[0] * b[0][2] + r[1] * b[1][2] + r[2] * b[2][2],
  ];
  return [row(a[0]), row(a[1]), row(a[2])];
}
export const apply = (m: Mat3, v: Vec3): Vec3 => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
/** O giro contrário. */
const undo = (m: Mat3, v: Vec3): Vec3 => add(add(scale(m[0], v[0]), scale(m[1], v[1])), scale(m[2], v[2]));
/** Inclinar, virar e tombar, em um giro só. */
const turned = ([pitch, yaw, roll]: Vec3): Mat3 => mul(rotY(yaw), mul(rotZ(roll), rotX(pitch)));

/** Joelho ou cotovelo: a junta do meio de dois ossos iguais, dobrada para o lado de `pole`. */
function bend(from: Vec3, to: Vec3, length: number, pole: Vec3): Vec3 {
  const line = sub(to, from);
  const distance = Math.min(length * 2 - 0.01, Math.hypot(...line));
  const along = unit(line);
  const side = unit(sub(pole, scale(along, dot(pole, along))));
  return add(add(from, scale(along, distance / 2)), scale(side, Math.sqrt(length ** 2 - (distance / 2) ** 2)));
}

const TAU = Math.PI * 2;
const wave = (t: number) => Math.sin(t * TAU);
const loop = (t: number) => ((t % 1) + 1) % 1;
/** Curva suave que passa por pontos [tempo, valor] de um ciclo de 0 a 1. */
function curve(points: readonly (readonly [number, number])[], t: number): number {
  const next = points.findIndex(([at]) => at >= t);
  if (next <= 0) return points[next === 0 ? 0 : points.length - 1]![1];
  const [a, b] = [points[next - 1]!, points[next]!];
  return mix(a[1], b[1], smooth(t, a[0], b[0]));
}

/** Como `curve`, mas sem parar em cada ponto: passa por eles embalado, com a velocidade `ends` nas pontas. */
function sweep(points: readonly (readonly [number, number])[], t: number, ends: readonly [number, number]): number {
  const i = Math.min(points.length - 2, Math.max(0, points.findIndex(([at]) => at >= t) - 1));
  const slope = (k: number) => {
    if (k === 0) return ends[0];
    if (k === points.length - 1) return ends[1];
    const [a, b] = [points[k - 1]!, points[k + 1]!];
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  const [[t0, from], [t1, to]] = [points[i]!, points[i + 1]!];
  const [gap, s] = [t1 - t0, (t - t0) / (t1 - t0)];
  const [s2, s3] = [s * s, s * s * s];
  return (2 * s3 - 3 * s2 + 1) * from + (s3 - 2 * s2 + s) * gap * slope(i)
    + (3 * s2 - 2 * s3) * to + (s3 - s2) * gap * slope(i + 1);
}

// ---------- O que uma pose diz ----------

/** `at`: tornozelo, no espaço do corpo. `pitch` positivo ergue a ponta. `out`: ponta para fora. `toes`: quanto os dedos dobram para cima. */
interface Foot { at: Vec3; pitch: number; out?: number; toes?: number }
/** `swing`: para a frente. `out`: para o lado. `bend`: cotovelo. `turn`: leva a mão para dentro. */
interface Arm {
  swing: number; out: number; bend: number; turn?: number;
  /** Lugar que o punho alcança, e quanto ele vale sobre os giros (0 a 1). */
  to?: Vec3; reach?: number;
  /** Para onde o cotovelo cai quando a mão alcança algo, com x para fora. */
  elbow?: Vec3;
  /** Mão: dobra para a palma, e para a frente. */
  wrist?: [palm: number, forward: number];
}
interface Pose {
  hip: Vec3;
  /** Giro do corpo inteiro em volta do quadril (deitar). Tronco e braços vão junto; os pés, não. */
  root?: Mat3;
  pelvis?: Vec3; chest?: Vec3; head?: Vec3;
  feet: [Foot, Foot];
  /** Para onde os joelhos apontam. */
  knees?: [Vec3, Vec3];
  /** Direção dos pés quando o corpo não está em pé. */
  footing?: Mat3;
  arms: [Arm, Arm];
  food?: boolean;
  /** A prancheta: onde está e como está virada. */
  board?: Board;
  /** A espátula: onde fica o cabo e para onde aponta. */
  tool?: Tool;
  /** A comida, quando não está entre as duas mãos. */
  foodAt?: Vec3;
  breath?: number;
  eyeOpen?: number; smile?: number; mouthOpen?: number; gaze?: [number, number];
}
/** `tip`: onde a ponta do lápis encosta no papel. */
export interface Board { at: Vec3; turn: Mat3; tip: Vec3 }
export interface Tool { at: Vec3; way: Vec3 }
export interface Solved {
  food: boolean;
  board?: Board;
  tool?: Tool;
  foodAt?: Vec3;
  /** quadril, peito, pescoço, 2x (ombro, cotovelo, punho), 2x (coxa, joelho, tornozelo) */
  joints: Vec3[];
  body: Mat3; hips: Mat3; spine: Mat3; chest: Mat3; neck: Mat3; head: Mat3; headAt: Vec3;
  /** Onde a coluna dobra, na cintura. */
  spineAt: Vec3;
  /** Clavículas: levam o ombro junto quando o braço sobe ou avança. */
  collars: [Mat3, Mat3];
  feet: [Mat3, Mat3]; toes: [Mat3, Mat3];
  wrists: [[number, number], [number, number]];
  breath: number; eyeOpen: number; smile: number; mouthOpen: number; gaze: [number, number];
}

type Body = Figure & Face;
type Act = (t: number, b: Body, name: Personality) => Pose;

/** Quanto um corpo largo afasta os braços do tronco. */
const roomy = (b: Body) => Math.max(0, Math.max(b.hip, b.waist) - b.chest * 0.9) * 0.05;
/** Pés parados, um pouco abertos. */
const planted = (b: Body, side: number, z = 0, out = 0.22): Foot => (
  { at: [side * (thighOf(b)[0] + 0.9), ANKLE, z], pitch: 0, out }
);

// ---------- Andar ----------

/** O jeito de cada um: braços, cadência do tronco, postura e queixo. */
const GAIT: Record<Personality, { arms: number; sway: number; stoop: number; chin: number; lift: number }> = {
  social: { arms: 1.15, sway: 1.1, stoop: 0, chin: -0.05, lift: 1.1 },
  glutton: { arms: 0.8, sway: 1.35, stoop: -0.05, chin: 0, lift: 0.9 },
  lazy: { arms: 0.55, sway: 0.9, stoop: 0.16, chin: 0.14, lift: 0.65 },
  grumpy: { arms: 0.9, sway: 0.7, stoop: 0.09, chin: 0.1, lift: 1 },
};
/** Do tornozelo ao calcanhar e à bola do pé: é sobre eles que a sola rola. */
const HEEL = -2.6;
const BALL = 3.8;
/** Até onde os dedos dobram. Com o calcanhar no ar, eles continuam chatos no chão, como em um pé de verdade. */
const TOE_BEND = 1;
/** Dedos de um pé com a sola em `pitch`. `grounded`: 1 no chão, 0 no ar, onde eles relaxam. */
const toesOf = (pitch: number, grounded: number) => Math.min(TOE_BEND, Math.max(0, -pitch)) * grounded;

// As curvas abaixo são as de uma pessoa andando. Fase 0: o calcanhar toca o chão.
/** Ângulo do pé: toca com o calcanhar, assenta, ergue o calcanhar e sai pela ponta. */
const FOOT_PITCH = [[0, 0.36], [0.09, 0], [0.36, 0], [0.5, -0.36], [0.6, -0.85], [0.72, -0.62], [0.88, 0.26], [1, 0.36]] as const;
/** Joelho da perna de apoio: cede ao receber o peso e estica ao passar por cima do pé. */
const KNEE = [[0, 0.2], [0.12, 0.42], [0.3, 0.24], [0.44, 0.36], [0.6, 0.8]] as const;

/** Tornozelo de um pé que apoia em `ground` com a sola em `pitch`. */
function rolling(ground: number, pitch: number): [z: number, y: number] {
  const pivot = pitch > 0 ? HEEL : BALL;
  const [cos, sin] = [Math.cos(pitch), Math.sin(pitch)];
  return [ground + pivot - pivot * cos - ANKLE * sin, ANKLE * cos - pivot * sin];
}

/** Um pé ao longo do ciclo. No chão, recua na velocidade em que o corpo avança: não patina. */
interface Tread { z: number; y: number; pitch: number; toes: number }
function step(phase: number, lift: number): Tread {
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
  const z = (2 * s3 - 3 * s2 + 1) * from[0] + (s3 - 2 * s2 + s) * back * 0.6 + (3 * s2 - 2 * s3) * to[0] + (s3 - s2) * back * 0.35;
  const y = mix(from[1], to[1], smooth(s, 0, 0.8)) + Math.sin(Math.PI * s ** 0.75) * 1.5 * lift;
  return { z, y, pitch, toes: toesOf(pitch, 1 - smooth(s, 0, 0.3)) };
}

const walk: Act = (t, b, name) => {
  const gait = GAIT[name];
  const feet = [step(t, gait.lift), step(t + 0.5, gait.lift)] as const;
  const [thighX] = thighOf(b);
  // Os pés pisam quase em linha, mais perto do que a largura da bacia.
  const line = thighX * 0.62 + 0.5;
  /** Quanto do peso está em cada perna: passa de uma para a outra com os dois pés no chão. */
  const load = (phase: number) => { const p = loop(phase); return p > 0.62 ? 0 : smooth(p, -0.03, 0.11) * (1 - smooth(p, 0.49, 0.62)); };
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
  };
};

// ---------- Correr ----------

/** Como em GAIT, mas correndo: `pump` é a força dos braços, e `lift`, o quanto o calcanhar sobe. */
const RUN: Record<Personality, { pump: number; lean: number; chin: number; lift: number; bounce: number }> = {
  social: { pump: 1.1, lean: 0.17, chin: -0.06, lift: 1.05, bounce: 1.15 },
  glutton: { pump: 0.85, lean: 0.1, chin: 0, lift: 0.85, bounce: 1.1 },
  lazy: { pump: 0.6, lean: 0.24, chin: 0.05, lift: 0.75, bounce: 0.8 },
  grumpy: { pump: 1.15, lean: 0.27, chin: 0.02, lift: 1, bounce: 0.85 },
};
/** Ângulo do pé: pisa quase chato, sai pela ponta e fica apontado para trás enquanto a perna dobra. */
const RUN_PITCH = [[0, 0.12], [0.05, 0], [0.17, 0], [0.35, -1], [0.5, -1.35], [0.72, -0.5], [0.9, 0.18], [1, 0.12]] as const;
/** Velocidade do chão em relação ao corpo, por ciclo. */
const RUN_BACK = -(RUN_REACH.front + RUN_REACH.back) / RUN_STANCE;
const TOE_OFF = rolling(-RUN_REACH.back, -1);
const TOUCHDOWN = rolling(RUN_REACH.front, 0.12);

/** Um pé ao longo da corrida. No ar: calcanhar ao bumbum, joelho à frente, e já recuando ao pisar. */
function bound(phase: number, lift: number): Tread {
  const p = loop(phase);
  const pitch = curve(RUN_PITCH, p);
  if (p <= RUN_STANCE) {
    const [z, y] = rolling(RUN_REACH.front + RUN_BACK * p, pitch);
    return { z, y, pitch, toes: toesOf(pitch, 1) };
  }
  const z = sweep([[RUN_STANCE, TOE_OFF[0]], [0.5, -15.5], [0.68, -3], [0.85, 9], [0.94, 9.6], [1, TOUCHDOWN[0]]], p, [RUN_BACK * 0.7, RUN_BACK * 0.7]);
  const y = sweep([[RUN_STANCE, TOE_OFF[1]], [0.5, 5 + 8 * lift], [0.66, 5 + 9 * lift], [0.84, 4 + 4.5 * lift], [0.94, 5], [1, TOUCHDOWN[1]]], p, [20, -14]);
  return { z, y, pitch, toes: toesOf(pitch, 1 - smooth(p, RUN_STANCE, RUN_STANCE + 0.12)) };
}

const run: Act = (t, b, name) => {
  const style = RUN[name];
  const feet = [bound(t, style.lift), bound(t + 0.5, style.lift)] as const;
  const line = thighOf(b)[0] * 0.45 + 0.4;
  // Mais alto no meio do salto; mais baixo quando a perna de apoio cede, com o corpo em cima dela.
  const bounce = Math.cos((t - (RUN_STANCE + 0.5) / 2) * 2 * TAU);
  /** 1 com o peso no pé esquerdo; -1, no direito. */
  const weight = Math.cos((t - RUN_STANCE / 2) * TAU);
  /** 1 quando o joelho esquerdo está todo à frente. */
  const ahead = Math.cos((t + 0.12) * TAU);
  const arm = (side: number): Arm => {
    const swing = -side * ahead;
    const late = -side * Math.cos((t + 0.07) * TAU);
    // Cotovelo dobrado: atrás abre um pouco, à frente a mão sobe até o peito.
    return {
      swing: (swing * 0.72 - 0.12) * style.pump, out: 0.2 + roomy(b), bend: 1.5 + late * 0.3 * style.pump,
      turn: 0.26, wrist: [0.3, 0],
    };
  };
  return {
    hip: [weight * 0.5, b.hipY - 1.4 + bounce * 1.1 * style.bounce, 0],
    pelvis: [0.1, -ahead * 0.17, weight * 0.06],
    // Quem corre cai para a frente, e os ombros giram contra a bacia.
    chest: [style.lean - bounce * 0.025, ahead * 0.22, -weight * 0.04],
    head: [style.chin + 0.03 + bounce * 0.03, ahead * 0.03, 0],
    feet: feet.map(({ z, y, pitch, toes }, i) => ({ at: [(i ? -1 : 1) * line, y, z], pitch, toes, out: 0.05 })) as [Foot, Foot],
    arms: [arm(1), arm(-1)],
    mouthOpen: name === 'grumpy' ? 0 : 0.3 + bounce * 0.12, breath: wave(t * 2) * 0.4,
  };
};

// ---------- Parado e dançando ----------

/** Um gesto que começa, dura e termina, dentro de um ciclo. */
const during = (t: number, from: number, to: number, ease = 0.07) => smooth(t, from, from + ease) * (1 - smooth(t, to - ease, to));
/** Para onde se olha, ao longo do ciclo: demora em um lado, volta e depois procura o outro. */
const GLANCE = [[0, 0], [0.1, 0], [0.17, 0.42], [0.32, 0.46], [0.4, 0.02], [0.57, -0.04], [0.64, -0.46], [0.8, -0.36], [0.88, 0], [1, 0]] as const;
/** Braços cruzados na frente do peito. */
const folded = (b: Body): [Arm, Arm] => {
  const fold = (x: number, y: number, z: number, side: number): Arm => (
    { swing: 0.5, out: 0.3, bend: 1.8, to: [side * x, b.hipY + SPINE + y, z + b.belly * 0.6 + b.chest * 0.7], reach: 1, wrist: [0.3, 0] }
  );
  return [fold(-3, -3.4, 4.6, 1), fold(-2.6, -4.8, 3.4, -1)];
};

/**
 * Parado: o peso em uma perna, e no meio do ciclo ele passa para a outra. Respira, olha em volta (os
 * olhos chegam antes da cabeça, e a cabeça, antes dos ombros) e faz um gesto da sua personalidade.
 */
const ride: Act = (t, b, name) => {
  /** 1 com o peso na perna esquerda; -1, na direita. */
  const weight = 1 - 2 * smooth(t, 0.42, 0.53) + 2 * smooth(t, 0.91, 1);
  const breathing = wave(t * 3);
  const glance = curve(GLANCE, t);
  const eyes = curve(GLANCE, loop(t + 0.015)) - glance;
  const stoop = name === 'lazy' ? 0.17 : name === 'grumpy' ? 0.04 : 0;
  const hang = (side: number): Arm => ({
    // Do lado do quadril alto, o braço encosta no corpo e dobra um pouco mais.
    swing: 0.03 - stoop * 0.5 + breathing * 0.015, out: 0.14 + roomy(b) + breathing * 0.012,
    bend: 0.27 + side * weight * 0.07, turn: 0.25, wrist: [0.15, 0],
  });
  const arms: [Arm, Arm] = [hang(1), hang(-1)];
  let [yawn, tap] = [0, 0];
  if (name === 'grumpy') {
    arms.splice(0, 2, ...folded(b));
    // O pé livre bate no chão, impaciente.
    tap = during(t, 0.6, 0.86) * (0.5 - 0.5 * Math.cos((t - 0.6) * 24 * TAU));
  } else if (name === 'social') {
    // Mão na cintura
    arms[1] = { ...arms[1], to: [-(b.hip + 1.5), b.hipY + 3.4, 0.6], reach: during(t, 0.1, 0.46), elbow: [1, 0.1, -0.5], wrist: [0.2, 0] };
  } else if (name === 'glutton') {
    // Alisa a barriga
    const rub = t * 12 * TAU;
    arms[1] = { ...arms[1], to: [-0.6 + Math.cos(rub) * 1.3, b.hipY + 5.4 + Math.sin(rub) * 0.9, b.waist * 0.74 + b.belly + 1.9], reach: during(t, 0.58, 0.88), wrist: [0.4, 0] };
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

const dance: Act = (t, b, name) => {
  const side = wave(t);
  if (name === 'grumpy') {
    // Ranzinza não dança: braços cruzados e o pé batendo no ritmo.
    const tap = Math.max(0, wave(t * 2));
    return {
      hip: [-0.9, b.hipY - 0.1, 0], pelvis: [0, 0, -0.06], chest: [-0.05, 0, 0.06],
      head: [0.06, side * 0.14, 0.05],
      feet: [{ ...planted(b, 1, 1.5, 0.35), pitch: tap * 0.35 }, planted(b, -1)],
      arms: folded(b),
      gaze: [side * 0.4, 0],
    };
  }
  // Passo para o lado, dois por ciclo: os joelhos marcam cada batida e o quadril chega antes do peito.
  const low = name === 'lazy' ? 0.5 : 1;
  const dip = 0.5 - 0.5 * Math.cos(t * 2 * TAU);
  const late = wave(t - 0.07);
  const free = (s: number) => Math.max(0, -s * side) ** 1.5;
  const arm = (s: number): Arm => {
    const up = 0.5 + 0.5 * s * late;
    return { swing: mix(0.2, 2.2, up * low), out: 0.4 + up * 0.35 * low, bend: mix(1.5, 0.9, up * low), turn: 0.1, wrist: [0.1, late * 0.3] };
  };
  const foot = (s: number): Foot => ({
    at: [s * (thighOf(b)[0] + 1.8) + side * 0.6, ANKLE + free(s) * 2.6 * low, 0.6 + free(s) * 1.2], pitch: -free(s) * 0.5 * low, out: 0.3,
  });
  return {
    hip: [side * 2.4, b.hipY - 1.1 - (1 - dip) * 1.3 * low, 0],
    pelvis: [0.02, side * 0.12, side * 0.16 * low],
    chest: [0.04, -late * 0.2, -late * 0.12],
    head: [0.03 + (1 - dip) * 0.07, late * 0.12, late * 0.1],
    feet: [foot(1), foot(-1)],
    arms: [arm(1), arm(-1)],
    mouthOpen: name === 'lazy' ? 0 : 0.6, smile: name === 'lazy' ? 0.6 : 1.3,
  };
};

// ---------- Deitar e dormir ----------

/** Em pé, o cotovelo cai para baixo e para fora. */
const ELBOW: Vec3 = [0.55, -1, -0.35];
/** Altura do colchão, em unidades do Red. */
const MATTRESS = BUNK.height / CHARACTER_SCALE;
/** Um pouco menos que um quarto de volta: o travesseiro ergue os ombros. */
const RECLINE = 1.42;

/**
 * De costas para a cama: olha para trás, inclina o tronco, apoia as mãos e senta. Boceja, puxa as
 * pernas e deita de costas, com a sola dos pés virada para o vidro.
 */
const lie = (t: number, b: Body): Pose => {
  // O último quadro da folha já é deitado por completo.
  const k = Math.min(1, (t * CLIPS.lie.length) / (CLIPS.lie.length - 1));
  const [seat, swing, fall] = [lieSeat(k), lieSwing(k), lieFall(k)];
  const deep = b.hip * 0.72;
  const hip: Vec3 = [0, mix(b.hipY, deep + 0.4, seat), 0];
  const root = rotX(-fall * RECLINE);
  /** Ninguém senta de tronco reto: ele vai à frente para o peso continuar sobre os pés. */
  const hinge = Math.sin(smooth(k, 0.08, 0.46) * Math.PI);
  // Arredondado: sin(π) não dá zero exato, e o bocejo nunca terminaria.
  const yawn = Math.max(0, Math.sin(smooth(k, 0.43, 0.68) * Math.PI) - 1e-6);
  const brace = smooth(k, 0.1, 0.24) * (1 - smooth(k, 0.42, 0.5));
  const prop = smooth(k, 0.6, 0.7) * (1 - smooth(k, 0.8, 0.95));
  /** No fim, as mãos descansam na barriga. */
  const rest = smooth(k, 0.84, 1);
  const half = legOf(b) / 2;
  const [thighX] = thighOf(b);
  const foot = (side: number): Foot => {
    // Uma perna sobe um pouco depois da outra.
    const up = smooth(k, side > 0 ? 0.55 : 0.59, side > 0 ? 0.76 : 0.8);
    // Em pé, a perna alcança o chão inteira; sentado, só a canela pende da beirada.
    const floor = Math.max(ANKLE - MATTRESS * seat, hip[1] - mix(legOf(b), half, seat) - 1);
    const sitting: Vec3 = [side * (thighX + 0.8), floor, mix(0, half + 0.5, seat)];
    const lying: Vec3 = [side * (thighX + 0.6), ANKLE + 0.4, legOf(b) - 0.35];
    const at = between(sitting, lying, up);
    at[1] += Math.sin(up * Math.PI) * 5;
    return { at, pitch: mix(-0.12 * seat, 1.3, up), out: 0.25 };
  };
  const arm = (side: number): Arm => {
    const mouth = side < 0 ? yawn : 0;
    return {
      swing: mix(0.05, 0.32, fall), out: mix(0.16, 0.3, seat) + roomy(b), bend: mix(0.3, 0.95, fall), turn: mix(0.2, 0.55, fall),
      to: mouth > 0
        ? [side * 1.6, hip[1] + SPINE + 7, 7.2]
        : between(
          [side * (b.hip + 2), mix(MATTRESS * (1 - seat) + 1.4, 1.4, Math.max(seat, prop)), mix(-5, -8, prop)],
          [side * 3.4, hip[1] + b.waist * 0.8 + b.belly + 1.9, -6], rest,
        ),
      reach: Math.max(mouth, brace, prop * 0.8, rest),
      // Deitado, o cotovelo cai para o colchão, que está às costas.
      elbow: between(ELBOW, [1.1, -0.1, -1], rest), wrist: [0.15, brace * -0.7],
    };
  };
  return {
    hip, root,
    pelvis: [hinge * 0.35 - seat * (1 - fall) * 0.1, 0, 0],
    chest: [hinge * 0.62 + seat * (1 - fall) * 0.1 - yawn * 0.14 + Math.sin(fall * Math.PI) * 0.3, 0, 0],
    head: [hinge * 0.3 - yawn * 0.2 + Math.sin(fall * Math.PI) * 0.35 + fall * 0.08, hinge * (1 - seat) * 0.5, 0],
    feet: [foot(1), foot(-1)],
    knees: [[0.15, 0.2 + swing * 3, 1], [-0.15, 0.2 + swing * 3, 1]],
    arms: [arm(1), arm(-1)],
    mouthOpen: yawn, smile: mix(b.smile, 0.3, seat),
    eyeOpen: mix(b.eye, 0, Math.max(smooth(k, 0.75, 0.95), yawn * 0.9)),
  };
};

/** O mesmo começo, mas termina de ladinho: joelhos dobrados e uma mão embaixo do rosto. */
const lieSide = (t: number, b: Body): Pose => {
  const back = lie(t, b);
  const k = Math.min(1, (t * CLIPS.lie.length) / (CLIPS.lie.length - 1));
  const roll = lieRoll(k);
  // De lado, quem encosta no colchão é a largura do quadril. A frente do corpo vira para -x.
  const hip: Vec3 = [roll * 4, mix(back.hip[1], b.hip * 0.92 + 0.4, roll), 0];
  const aside = rotZ(roll * 1.42);
  const half = legOf(b) / 2;
  const curl = (foot: Foot, x: number, y: number, z: number): Foot => (
    { at: between(foot.at, [x, y, z], roll), pitch: mix(foot.pitch, 0.9, roll), out: 0.1 }
  );
  const tuck = (arm: Arm, to: Vec3): Arm => ({ ...arm, elbow: ELBOW, to: between(arm.to!, to, roll), reach: Math.max(arm.reach!, roll), wrist: [0.2, 0] });
  const chest = SPINE * 0.98;
  return {
    ...back,
    hip, root: mul(aside, back.root!),
    head: [back.head![0] + roll * 0.18, 0, roll * 0.12],
    // A perna de cima dobra mais que a de baixo.
    feet: [curl(back.feet[0], -1.5, 2.6, half * 1.25), curl(back.feet[1], -3, b.hip * 1.25 + 1.4, half * 0.95)],
    knees: [between(back.knees![0], [-1, 0, 0.3], roll), between(back.knees![1], [-1, 0.1, 0.2], roll)],
    footing: aside,
    arms: [tuck(back.arms[0], [-4.6, 2.2, -chest - 7.5]), tuck(back.arms[1], [-5.4, b.chest * 0.9 + 1.5, -chest + 1.5])],
  };
};

/** De olhos fechados, com a boca acompanhando a respiração. */
const asleep = (pose: Pose, t: number, name: Personality): Pose => ({
  ...pose, breath: wave(t), eyeOpen: 0, smile: name === 'grumpy' ? -0.6 : 0.5, mouthOpen: Math.max(0, wave(t - 0.05)) * 0.4,
});

// ---------- Escada ----------

/**
 * Escada do beliche. Enquanto o corpo sobe, o pé de apoio desce em relação a ele na mesma medida:
 * assim fica parado no degrau. Pés e mãos se alternam, em cruz.
 */
const climb: Act = (t, b) => {
  const rung = RUNG / CHARACTER_SCALE;
  /** Altura em relação ao corpo: um degrau acima no começo do apoio, e zero no fim. */
  const grip = (phase: number) => { const p = loop(phase); return p < 0.5 ? rung * (1 - p * 2) : rung * smooth(p, 0.52, 0.96); };
  /** Fora do apoio, afasta-se da escada para passar pelo degrau. */
  const clear = (phase: number) => { const p = loop(phase); return p < 0.5 ? 0 : Math.sin((p - 0.5) * TAU); };
  const push = Math.cos(t * TAU);
  const foot = (side: number, phase: number): Foot => ({
    at: [side * (thighOf(b)[0] + 0.5), ANKLE + grip(phase), 3.4 - clear(phase) * 3], pitch: -clear(phase) * 0.35, out: 0.15,
  });
  const arm = (side: number, phase: number): Arm => ({
    swing: 1.6, out: 0.3, bend: 0.8, to: [side * 5.4, b.hipY + SPINE + 1.5 + grip(phase), 9.6 - clear(phase) * 2.2], reach: 1,
    wrist: [0.1 + clear(phase) * 0.2, 0],
  });
  return {
    // O peso passa para o lado do pé que empurra.
    hip: [wave(t) * 1.1, b.hipY - 0.6, -1.6 - b.belly * 0.4],
    pelvis: [0.08, push * 0.05, wave(t) * 0.07],
    chest: [0.13, -push * 0.09, -wave(t) * 0.07],
    head: [-0.22, push * 0.1, 0],
    feet: [foot(1, t), foot(-1, t + 0.5)],
    knees: [[0.5, 0, 1], [-0.5, 0, 1]],
    arms: [arm(1, t + 0.5), arm(-1, t)],
  };
};

// ---------- Pendurado ----------

/** Seguro pelo alto, na ponta do cursor: ombros encolhidos, braços abertos e as pernas soltas, que balançam. */
const dangle: Act = (t, b) => {
  const leg = (side: number): Foot => {
    const kick = wave(t + (side > 0 ? 0 : 0.5));
    return { at: [side * (thighOf(b)[0] + 1.1), ANKLE + 1.6 + Math.max(0, kick) * 1.4, -1.5 + kick * 3.2], pitch: -0.75 - kick * 0.15, out: 0.25 };
  };
  const arm = (side: number): Arm => ({
    swing: 0.2 + wave(t + side * 0.2) * 0.12, out: 0.75 + roomy(b) + wave(t * 2 + side * 0.1) * 0.05, bend: 0.75, turn: 0.1, wrist: [0.25, 0],
  });
  return {
    hip: [0, b.hipY, 0],
    pelvis: [-0.08, wave(t) * 0.06, 0], chest: [0.08, -wave(t) * 0.05, 0], head: [0.2, wave(t) * 0.08, 0],
    feet: [leg(1), leg(-1)], arms: [arm(1), arm(-1)],
  };
};

// ---------- Tratar a água ----------

/** Anota na prancheta e, de tempos em tempos, ergue a cabeça para conferir o filtro. */
const inspect: Act = (t, b) => {
  const look = smooth(t, 0.52, 0.62) * (1 - smooth(t, 0.9, 1));
  const writing = 1 - look;
  const at: Vec3 = [1.4, b.hipY + 7.6, 8.2 + b.belly * 0.9 + b.bust * 0.5];
  const turn = rotX(0.85);
  /** Um ponto da prancheta, na régua dela. */
  const on = (x: number, y: number, z: number): Vec3 => add(at, apply(turn, [x, y, z]));
  // A mão vai e vem na linha, e desce para a próxima
  const pen = [-0.6 + wave(t * 9) * 1.5 * writing, 2.2 - (t % 0.5) * 6 * writing] as const;
  const breathing = wave(t * 2);
  return {
    hip: [0.6, b.hipY - 0.15, 0], pelvis: [0.02, 0, 0.05],
    chest: [0.05 + breathing * 0.01, 0, -0.04],
    head: [0.34 - look * 0.5, look * 0.5, 0.03],
    feet: [planted(b, 1, -0.4), planted(b, -1, 1.3, 0.36)],
    arms: [
      // A esquerda segura por baixo; a direita escreve.
      { swing: 0.5, out: 0.25 + roomy(b), bend: 1.5, to: on(3.4, -4, 2.2), reach: 1, wrist: [0.3, 0] },
      { swing: 0.6, out: 0.3 + roomy(b), bend: 1.5, to: on(pen[0] - 2.6, pen[1] - 3, -3.4), reach: 1, wrist: [0.35, 0] },
    ],
    board: { at, turn, tip: on(...pen, -0.3 - look * 1.2) },
    gaze: [0, -0.35 + look * 0.6], breath: breathing * 0.4,
  };
};

/** O volante visto pelo Red, que o segura pela beirada mais próxima. */
const HANDWHEEL = {
  ahead: Math.abs(WATER_POSTS.valve.x) / CHARACTER_SCALE,
  height: STATION.valve.height / CHARACTER_SCALE,
  // O punho fica um pouco para fora do aro: quem o segura são os dedos
  grip: STATION.valve.radius / CHARACTER_SCALE + 1.5,
};
/** Puxa o volante para baixo com as duas mãos, solta e volta a pegar em cima. */
const valve: Act = (t, b) => {
  const pull = valvePull(t);
  const back = smooth(t, VALVE_RELEASE, 0.98);
  const free = Math.sin(smooth(t, VALVE_RELEASE, 1) * Math.PI);
  /** Onde as mãos estão no aro: 1 em cima, 0 embaixo. */
  const high = 1 - pull + back;
  const effort = Math.sin(pull * Math.PI);
  const arm = (side: number): Arm => {
    const angle = VALVE_SWEEP * (high - 0.5) + side * 0.13;
    const reach = HANDWHEEL.grip + Math.max(0, free) * 2;
    return {
      swing: 0.8, out: 0.25 + roomy(b), bend: 1.2, reach: 1, wrist: [0.4, 0],
      to: [side * 1.7, HANDWHEEL.height + Math.sin(angle) * reach, HANDWHEEL.ahead - Math.cos(angle) * reach],
    };
  };
  return {
    // O peso do corpo ajuda a puxar
    hip: [0, b.hipY - 0.7 - (1 - high) * 1.3, -0.8 - effort * 0.6],
    pelvis: [0.05, 0, 0], chest: [0.1 + (1 - high) * 0.14, 0, 0], head: [0.08 + (1 - high) * 0.08, 0, 0],
    feet: [planted(b, 1, 3.2), planted(b, -1, -3.4, 0.4)],
    arms: [arm(1), arm(-1)],
    gaze: [0, -0.1], breath: effort * 0.5,
  };
};

/** O bebedouro visto por quem bebe, que está de lado para o vidro. */
const BASIN = {
  ahead: -FOUNTAIN_POST.x / CHARACTER_SCALE,
  rim: (FOUNTAIN.height + FOUNTAIN.tall) / CHARACTER_SCALE,
  radius: FOUNTAIN.radius / CHARACTER_SCALE,
};
/**
 * Curva-se sobre a bacia, com o bumbum para trás para não cair, aperta o botão com a mão do lado do vidro, dá alguns
 * goles e se endireita, secando a boca com as costas da outra mão.
 */
const drink: Act = (t, b) => {
  const down = smooth(t, 0, 0.15) * (1 - smooth(t, 0.78, 0.92));
  const sip = smooth(t, 0.16, 0.22) * (1 - smooth(t, 0.7, 0.76));
  const gulp = sip * Math.sin(((t - 0.16) / 0.6) * 5 * Math.PI) ** 2;
  const press = smooth(t, 0.02, DRINK_JET.from) * (1 - smooth(t, DRINK_JET.to, 0.88));
  const wipe = smooth(t, 0.84, 0.91) * (1 - smooth(t, 0.94, 1));
  const front = 7 + b.belly * 0.3;
  return {
    hip: [0, b.hipY - 0.3 - down * 1.2, -down * 3.4],
    pelvis: [0.03 + down * 0.42, 0, 0], chest: [0.03 + down * 0.86, 0, 0], head: [0.03 + down * (0.66 + gulp * 0.05), 0, 0],
    feet: [planted(b, 1, 1.4), planted(b, -1, -2.2, 0.3)],
    arms: [
      // Apoiada na coxa e, no fim, na boca
      {
        swing: 0.1 + down * 0.5, out: 0.16 + roomy(b), bend: 0.3, reach: Math.max(down, wipe), wrist: [0.2, 0],
        to: wipe > 0 && down < 0.5 ? [1.2, b.hipY + SPINE + NECK + 2, 7.6] : [b.hip * 0.6 + 1, b.hipY - 7, front - 1],
      },
      {
        swing: 0.1 + down * 0.8, out: 0.16 + roomy(b), bend: 0.3, reach: press, wrist: [0.3, 0],
        to: [-BASIN.radius - 1.4, BASIN.rim - 0.8, BASIN.ahead - 5],
      },
    ],
    mouthOpen: sip * (0.55 - gulp * 0.3), eyeOpen: sip > 0.5 ? 0.35 : undefined, smile: 0.8, gaze: [0, -0.3 * down], breath: gulp * 0.4,
  };
};

// ---------- Trocar de roupa ----------

/** Os dois passos para trás, enquanto puxa as portas: quando cada pé sai do chão e volta, e onde pisa (0 a 1 do recuo). */
const STEPS_BACK: Record<1 | -1, [from: number, to: number, reach: number][]> = {
  [-1]: [[0.4, 0.6, 0.55], [0.82, 1, 1]],
  [1]: [[0.6, 0.82, 1]],
};
/**
 * De frente para o armário: segura os dois puxadores, recua com as portas, escolhe a roupa, agacha, salta girando, com
 * os braços junto do corpo, como quem patina, e termina de braços abertos, mostrando a roupa nova. A altura do salto e o
 * giro vêm de fora (closetVisit.ts). Aqui o corpo está sempre virado para +z.
 */
const change: Act = (t, b) => {
  const now = t * CHANGE.seconds;
  const at = (from: number, to: number) => smooth(now, from, to);
  /** Quanto já recuou, em unidades do Red. */
  const whole = (CLOSET.reach - CLOSET.clear) / CHARACTER_SCALE;
  const moved = (CLOSET.reach - changingDepth(now)) / CHARACTER_SCALE;
  const { from: off, to: landed } = CHANGE.jump;
  const crouch = at(off - 0.35, off - 0.1) * (1 - at(off - 0.1, off + 0.02));
  const flying = at(off, off + 0.1) * (1 - at(landed - 0.12, landed));
  const absorb = at(landed - 0.04, landed + 0.1) * (1 - at(landed + 0.1, landed + 0.36));
  const show = at(landed + 0.12, landed + 0.4) * (1 - at(CHANGE.seconds - 0.25, CHANGE.seconds));
  const choose = at(LET_GO.from + 0.1, LET_GO.to + 0.1) * (1 - at(off - 0.4, off - 0.2));
  const grip = at(0.02, 0.32) * (1 - at(LET_GO.from, LET_GO.to));
  const knob = knobPoint(now);
  const foot = (side: 1 | -1): Foot => {
    let [ground, lift] = [0, 0];
    for (const [from, to, reach] of STEPS_BACK[side]) {
      const part = smooth(now, from, to);
      ground += (reach - ground) * part;
      lift = Math.max(lift, Math.sin(part * Math.PI));
    }
    const stand = planted(b, side, moved - ground * whole, 0.24);
    // No ar, uma perna dobra mais que a outra, com as pontas para baixo
    const tuck = flying * (side > 0 ? 5.5 : 1.4);
    return {
      at: [stand.at[0] * (1 - flying * 0.45), ANKLE + lift * 1.7 + tuck, stand.at[2] - tuck * 0.55],
      pitch: -lift * 0.25 - flying * 0.75, out: stand.out,
    };
  };
  const arm = (side: 1 | -1): Arm => {
    const hold: Vec3 = [side * knob.x / CHARACTER_SCALE, CLOSET.knob.height / CHARACTER_SCALE - 0.6, (knob.depth - changingDepth(now)) / CHARACTER_SCALE - 2.2];
    // Cruzados no peito durante o giro; um dedo no queixo ao escolher
    const front = 7.6 + b.belly * 0.4 + b.bust * 0.6;
    const cross: Vec3 = [side * -2.2, b.hipY + SPINE - 1.5 + side * 1.2, front + side * 0.8];
    const chin: Vec3 = side > 0 ? [-1.6, b.hipY + 6.6, front] : [-1.2, b.hipY + SPINE + 5.2, front + 1];
    const reach = Math.max(grip, choose, flying);
    const to = flying > 0 ? cross : grip > choose ? hold : chin;
    return {
      swing: 0.05 + crouch * -0.9 + absorb * 0.5 + show * 0.35, out: 0.16 + roomy(b) + absorb * 0.5 + show * (side > 0 ? 2.1 : 1.75),
      bend: 0.3 + crouch * 0.4 + show * 0.1, to, reach, wrist: [0.2 - show * 0.3, 0],
    };
  };
  const down = crouch * 6.4 + absorb * 5;
  const glance = choose * Math.sin((now - LET_GO.to) * 7) * 0.4;
  return {
    hip: [0, b.hipY - 0.2 - grip * 0.8 - down, -down * 0.45 - grip * 0.8],
    pelvis: [0.02 + down * 0.05, 0, 0],
    chest: [0.03 + grip * 0.08 + down * 0.07 - show * 0.1 - choose * 0.05, 0, 0],
    head: [-choose * 0.22 - down * 0.05 - show * 0.08, glance, show * 0.1],
    feet: [foot(1), foot(-1)], arms: [arm(1), arm(-1)],
    smile: 0.8 + show * 0.6, mouthOpen: Math.max(flying * 0.45, show * 0.7), gaze: [glance, choose * 0.4], breath: show * 0.4,
  };
};

// ---------- Cozinha ----------

/** As duas mãos em volta de uma comida, que para um Red é do tamanho da cabeça. `up` e `front`: a partir do peito. */
const holding = (b: Body, side: number, up: number, front: number, hip = b.hipY): Arm => ({
  swing: 0.5, out: 0.25 + roomy(b), bend: 1.6,
  to: [side * 4.5, hip + SPINE + up, front + b.belly * 0.5 + b.bust * 0.5], reach: 1, wrist: [0.2, 0],
});
/** O mesmo andar, mais empertigado: quem leva algo grande joga o corpo um pouco para trás. */
const carry: Act = (t, b, name) => {
  const step_ = walk(t, b, name);
  const [pitch, yaw, roll] = step_.chest!;
  return {
    ...step_, chest: [pitch * 0.5 - 0.05, yaw * 0.35, roll], food: true,
    arms: [holding(b, 1, -2.5, 9.2, step_.hip[1]), holding(b, -1, -2.5, 9.2, step_.hip[1])],
  };
};

/** Puxa a porta com a mão esquerda, enfia a direita lá dentro, sai com a comida e empurra a porta com o cotovelo. */
const fetch: Act = (t, b) => {
  const pull = smooth(t, 0.1, 0.32);
  const search = smooth(t, 0.32, 0.44) * (1 - smooth(t, 0.56, 0.68));
  const hold = smooth(t, 0.58, 0.7);
  const chest = b.hipY + SPINE;
  const front = 9.2 + b.belly * 0.5 + b.bust * 0.5;
  const left: Vec3 = between([2 + pull * 7, chest + 1, 12 - pull * 5], [4.5, chest - 2.5, front], hold);
  const right: Vec3 = between([-3 + search * 3, chest - 3 + search * 5, 7 + search * 7], [-4.5, chest - 2.5, front], hold);
  return {
    hip: [0, b.hipY - 0.3 - search * 0.8, search * 1.2 - pull * (1 - hold) * 0.6],
    pelvis: [0.05 + search * 0.12, 0, 0], chest: [0.06 + search * 0.3, pull * (1 - hold) * 0.2, 0],
    head: [0.1 + search * 0.1, search * 0.25, 0],
    feet: [planted(b, 1, 1.6), planted(b, -1, -1.8, 0.35)],
    arms: [
      { swing: 0.6, out: 0.3 + roomy(b), bend: 1.2, to: left, reach: smooth(t, 0, 0.1), wrist: [0.25, 0] },
      { swing: 0.3, out: 0.25 + roomy(b), bend: 0.9, to: right, reach: Math.max(search, hold), wrist: [0.2, 0] },
    ],
    food: t > 0.66, smile: 1,
  };
};

/** À mesa, cada um se vira para o meio dela. */
const TABLE_YAW = (({ stoolFront, stoolBack }) => (
  { eat: stoolBack, sit: stoolBack, eatAway: Math.PI - stoolFront, sitAway: Math.PI - stoolFront }))(DINER.stool.turn);
/** Para onde se vira quem trabalha na água ou usa a cozinha: 0 = para o vidro, π = para o fundo, passando pela direita. Ver workYaw. */
export const WORK_YAW = { inspect: 1.9, valve: 1.4, drink: 1.5, fetch: 2.2, cook: 2.69, pan: 2.69, serve: 2.85, slide: Math.PI, squat: 1.5, seated: 1.5, bathe: 1.25, ...TABLE_YAW } as const;

const { pan: PAN, stove: STOVE, buffet: BUFFET, dish: DISH } = KITCHEN;
/** Um ponto do chão da cozinha, visto por quem trabalha ali: para a esquerda e para a frente dele, em unidades do Red. */
function seenFrom(post: { x: number; depth: number }, yaw: number, x: number, depth: number): [aside: number, ahead: number] {
  const [dx, deep] = [(x - post.x) / CHARACTER_SCALE, (depth - post.depth) / CHARACTER_SCALE];
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  return [dx * cos + deep * sin, dx * sin - deep * cos];
}
/** Punho no cabo, a partir do meio do fundo da frigideira deitada. O cabo sobe em direção à mão. */
export const PAN_GRIP: Vec3 = [0, 9.5, -26.4];
/** O fundo da frigideira, que nunca sai da chapa, visto por quem cozinha. */
export const PAN_AT: Vec3 = (([aside, ahead]): Vec3 => [aside, STOVE.height / CHARACTER_SCALE + 0.4, ahead])(
  seenFrom(KITCHEN_POSTS.stove, WORK_YAW.cook, PAN.x, PAN.depth));
const PAN_HANDLE = add(PAN_AT, PAN_GRIP);
/** Tamanho da espátula, do punho à ponta: ver bake-models.mjs. */
export const SPATULA = 27;

/** Segura o cabo com a mão direita e, com a esquerda, joga a comida na frigideira, que não sai do lugar. */
const pan: Act = (t, b) => {
  const toss = smooth(t, 0.5, 1);
  const hand: Vec3 = [4.6, b.hipY + 9.5, 9.6 + b.belly * 0.5 + b.bust * 0.5 + toss * 2.5];
  const inHand = add(hand, [-0.6, 2, 2.4]);
  return {
    hip: [0, b.hipY - 0.3, 0], pelvis: [0.05, 0, 0], chest: [0.14, 0, 0], head: [0.2, 0, 0],
    feet: [planted(b, 1, 0.8), planted(b, -1, -0.8, 0.36)],
    arms: [
      { swing: 0.6, out: 0.3 + roomy(b), bend: 1.4, to: hand, reach: 1, wrist: [0.3, 0] },
      { swing: 0.6, out: 0.3 + roomy(b), bend: 1, to: PAN_HANDLE, reach: smooth(t, 0.05, 0.5), wrist: [0.35, 0] },
    ],
    food: true, foodAt: add(between(inHand, add(PAN_AT, [0, 6, 0]), toss), [0, Math.sin(toss * Math.PI) * 6, 0]),
    gaze: [0, -0.3], smile: 1,
  };
};

/** Segura o cabo com a direita e mexe a comida com a espátula na esquerda; de vez em quando, a joga para o alto. */
const cook: Act = (t, b) => {
  const flip = smooth(t, 0.62, 0.7) * (1 - smooth(t, 0.74, 0.86));
  const stir = (1 - smooth(t, 0.52, 0.6)) + smooth(t, 0.9, 1);
  const round = t * 4 * TAU;
  const hand: Vec3 = [3.4 + Math.cos(round) * 0.6 * stir, b.hipY + 11.5 + flip * 2.5, 10.4 + b.belly * 0.5 + Math.sin(round) * 0.8 * stir - flip];
  const tip = add(PAN_AT, [2 + Math.cos(round) * 4 * stir, 1.5 + flip * 9, -4 + Math.sin(round) * 3 * stir]);
  return {
    hip: [0.4, b.hipY - 0.15, 0], pelvis: [0.03, 0, 0.04], chest: [0.16 - flip * 0.08, -0.04, -0.03],
    head: [0.24 - flip * 0.2, 0, 0],
    feet: [planted(b, 1, 0.8), planted(b, -1, -0.8, 0.36)],
    arms: [
      { swing: 0.6, out: 0.25 + roomy(b), bend: 1.3, to: hand, reach: 1, wrist: [0.3, 0] },
      { swing: 0.6, out: 0.3 + roomy(b), bend: 1, to: PAN_HANDLE, reach: 1, wrist: [0.35, 0] },
    ],
    tool: { at: hand, way: unit(sub(tip, hand)) },
    food: true, foodAt: add(PAN_AT, [Math.cos(round) * 1.6 * stir, 6 + flip * 11, Math.sin(round) * 1.6 * stir]),
    gaze: [0, -0.3 + flip * 0.4], smile: 1,
  };
};

/** Onde a comida fica na travessa, vista por quem serve. */
export function servedAt(): Vec3 {
  const [aside, ahead] = seenFrom(KITCHEN_POSTS.buffet, WORK_YAW.serve, BUFFET.x + DISH.x, BUFFET.depth + DISH.depth);
  return [aside, (BUFFET.height + 1.2 * CM) / CHARACTER_SCALE, ahead];
}
/** Debruça sobre o balcão, põe a comida na travessa com as duas mãos, recua e bate uma na outra: serviço feito. */
const serve: Act = (t, b) => {
  const out = smooth(t, 0.1, 0.42);
  const back = smooth(t, 0.56, 0.74);
  const lean = out * (1 - back);
  const front = 9.2 + b.belly * 0.5 + b.bust * 0.5;
  const dish = servedAt();
  const clap = smooth(t, 0.7, 0.78) * (1 - smooth(t, 0.94, 1)) * Math.abs(Math.cos((t - 0.76) * 5 * TAU));
  const hand = (side: number): Arm => {
    const near: Vec3 = [side * (4.5 - clap * 2.9), b.hipY + SPINE - 2.5, front];
    const far: Vec3 = [dish[0] + side * 4.5, dish[1] - 0.4, dish[2] - 4.6];
    return { swing: 0.7, out: 0.25 + roomy(b), bend: 1.2, to: between(near, far, lean), reach: 1, wrist: [0.2, 0] };
  };
  const held: Vec3 = [0, b.hipY + SPINE - 0.9, front + 2.6];
  return {
    hip: [0, b.hipY - 0.3 - lean * 1.6, lean * 1.2], pelvis: [0.03 + lean * 0.26, 0, 0], chest: [0.02 + lean * 0.42, 0, 0],
    head: [0.12 - lean * 0.16, 0, 0], feet: [planted(b, 1, 1.2), planted(b, -1, -1.6, 0.3)],
    arms: [hand(1), hand(-1)],
    food: true, foodAt: add(between(held, dish, out), [0, Math.sin(out * Math.PI) * 2.5, 0]),
    gaze: [0, -0.35 + back * 0.3], smile: 1,
  };
};

/** Altura da cadeira de rolha e quanto o quadril fica atrás dos pés, em unidades do Red. */
const STOOL = DINER.stool.height / CHARACTER_SCALE;
const BEHIND = DINER.stool.ahead / CHARACTER_SCALE;
const seatHip = (b: Body) => STOOL + b.hip * 0.72 + 0.2;
/** À mesa, os pés não saem do lugar: o corpo é que vai para trás, até a cadeira. Assim ninguém dá um salto ao se sentar. */
const tableFoot = (b: Body, side: number): Foot => ({ at: [side * (thighOf(b)[0] + 0.8), ANKLE, side * 0.9], pitch: 0, out: 0.15 });
const TABLE_KNEES: [Vec3, Vec3] = [[0.15, 1, 0.7], [-0.15, 1, 0.7]];
/** As mãos com a comida, com o quadril em `hip`. */
const seatedArm = (b: Body, side: number, up: number, front: number, hip: Vec3) => holding(b, side, up, front + hip[2], hip[1]);

/** De em pé, com a comida nas mãos, até sentado: debruça, desce e se endireita. */
const sit: Act = (t, b) => {
  // Termina antes do fim: a última foto do modo de imagens é a de t = 0,8
  const down = smooth(t, 0.08, 0.8);
  const lean = Math.sin(down * Math.PI);
  const hip: Vec3 = [0, mix(b.hipY - 0.3, seatHip(b), down), -BEHIND * smooth(t, 0, 0.7)];
  const arm = (side: number) => seatedArm(b, side, mix(-2.5, -1.2, down), mix(9.2, 9.4, down) + lean * 3, hip);
  return {
    hip, pelvis: [lean * 0.2 - down * 0.04, 0, 0], chest: [lean * 0.42 + down * 0.06, 0, 0], head: [0.1 - lean * 0.1, 0, 0],
    feet: [tableFoot(b, 1), tableFoot(b, -1)], knees: TABLE_KNEES,
    arms: [arm(1), arm(-1)], food: true, smile: 1, gaze: [0, -0.35],
  };
};
/** Sentado: leva à boca com as duas mãos, morde, abaixa e mastiga. */
const eat: Act = (t, b) => {
  const raise = smooth(t, 0.04, 0.24) * (1 - smooth(t, 0.4, 0.58));
  const bite = smooth(t, 0.2, 0.28) * (1 - smooth(t, 0.33, 0.38));
  const chewing = smooth(t, 0.4, 0.46) * (1 - smooth(t, 0.92, 1));
  const chew = chewing * Math.abs(Math.sin(t * 3.5 * TAU));
  const hip: Vec3 = [0, seatHip(b), -BEHIND];
  const arm = (side: number) => seatedArm(b, side, mix(-1.2, 6.4, raise), mix(9.4, 9.8, raise), hip);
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

// ---------- Banheiro ----------

const TOILET_HANDLE = TOILET_KNOB.height / CHARACTER_SCALE;
/** Corre a porta para a esquerda com a mão direita, até ela seguir no embalo. Está de costas para o vidro. */
const slide: Act = (t, b) => {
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
/** O assento, que não se vê, em unidades do Red: a altura, e quanto o quadril e os pés ficam atrás e à frente do meio da garrafa. */
const BOWL = { height: TOILET.seat.height / CHARACTER_SCALE, back: -TOILET.seat.x / CHARACTER_SCALE, feet: 5 };
const bowlHip = (b: Body): Vec3 => [0, BOWL.height + b.hip * 0.72 + 0.2, BOWL.back];
/** Debruçado, com um cotovelo no joelho e o queixo na mão; a outra mão descansa na coxa. É o que faz a sombra se ler. */
const pondering = (b: Body, amount: number, nod: number, [, hipY, back]: Vec3): Pick<Pose, 'pelvis' | 'chest' | 'head' | 'arms'> => {
  const lean = amount * (0.52 + nod * 0.05);
  const shoulderY = hipY + SPINE * Math.cos(lean), chestZ = back + SPINE * Math.sin(lean);
  return {
    pelvis: [lean * 0.7, 0, 0], chest: [lean * 1.25, 0, 0], head: [amount * (0.3 + nod * 0.08), 0, 0],
    arms: [
      { swing: 0.1, out: 0.14 + roomy(b), bend: 0.3, to: [1.2, shoulderY + 4.4, chestZ + 9.4], reach: amount, elbow: [0.2, -1, 0.5] },
      { swing: 0.1, out: 0.14 + roomy(b), bend: 0.3, to: [-b.hip * 0.5, hipY + b.leg + 0.6, back + 9.5], reach: amount, elbow: [0.6, -0.6, -0.4] },
    ],
  };
};
/** Dois passinhos para a frente, e desce até o assento. De trás para a frente, levanta-se. */
const squat: Act = (t, b) => {
  const down = smooth(t, 0.3, 0.8);
  const foot = (side: number, from: number): Foot => {
    const step = smooth(t, from, from + 0.2);
    return { ...planted(b, side, BOWL.feet * step), at: [side * (thighOf(b)[0] + 0.9), ANKLE + Math.sin(step * Math.PI) * 1.6, BOWL.feet * step] };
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
const seated: Act = (t, b) => ({
  ...pondering(b, 1, 0.5 - 0.5 * Math.cos(t * TAU), bowlHip(b)), hip: bowlHip(b),
  feet: [planted(b, 1, BOWL.feet), { ...planted(b, -1, BOWL.feet), pitch: Math.max(0, wave(t * 2)) * 0.3 }], smile: 0.4,
});

/**
 * Banho, de pé: na primeira metade, esfrega o cabelo com as duas mãos, de cabeça baixa; na segunda, estica um braço e o
 * esfrega com a outra mão. São gestos que se leem na sombra, com a roupa que ele já veste.
 */
const bathe: Act = (t, b) => {
  const arm = smooth(t, 0.44, 0.54) - smooth(t, 0.9, 1);
  const hair = 1 - arm;
  // Vai e vem inteiro no ciclo, para a volta não dar um tranco
  const rub = wave(t * 8), sway = wave(t);
  const lean = 0.06 + hair * 0.1;
  const hipY = b.hipY - 0.5;
  const chestY = hipY + SPINE * Math.cos(lean), chestZ = SPINE * Math.sin(lean);
  const scalp = (side: number): Vec3 => [side * (4.6 + rub * 0.4), chestY + 14.6 + rub * side * 0.7, chestZ + 3.4 + rub * side * 1.1];
  const stretched: Vec3 = [3.6, chestY + 1.6 + sway * 0.4, chestZ + 13.4];
  // Do ombro ao punho do outro braço
  const along = 0.55 + rub * 0.27;
  const rubbing: Vec3 = [2.2, chestY + 3.4, chestZ + 13.4 * along];
  return {
    hip: [sway * 0.4, hipY, 0], pelvis: [lean * 0.3, 0, sway * 0.03], chest: [lean, rub * 0.04, 0],
    head: [0.1 + hair * 0.22, arm * 0.15, rub * 0.04 * hair],
    feet: [planted(b, 1, 0.9), planted(b, -1, -0.9)],
    arms: [
      { swing: 0.6, out: 0.2 + roomy(b), bend: 0.6, to: between(scalp(1), stretched, arm), reach: 1, elbow: [0.5, -0.2, 0.8], wrist: [0.4 * hair, 0] },
      { swing: 0.6, out: 0.2 + roomy(b), bend: 0.6, to: between(scalp(-1), rubbing, arm), reach: 1, elbow: [0.7, -0.3, 0.6], wrist: [0.4, 0] },
    ],
    smile: 0.7,
  };
};

const ACTS: Record<Clip, Act> = {
  slide, squat, seated, bathe,
  dangle, inspect, valve, drink, change, fetch, cook, pan, serve, carry, carryAway: carry, carryToward: carry,
  eatAway: eat, sit, sitAway: sit,
  walk, away: walk, toward: walk, run, runAway: run, runToward: run, ride, eat, dance, lie, lieSide, climb,
  sleep: (t, b, name) => asleep(lie(1, b), t, name),
  sleepSide: (t, b, name) => asleep(lieSide(1, b), t, name),
};
/** Para onde o corpo aponta quando o jogo não diz. */
const YAW: Record<Clip, number> = {
  walk: 1.25, away: Math.PI - 0.22, toward: 0.2, run: 1.25, runAway: Math.PI - 0.22, runToward: 0.2, ride: 0.3, carry: 1.25, carryAway: Math.PI - 0.22, carryToward: 0.2, dance: 0.2, climb: Math.PI - 0.16, dangle: 0.35, change: Math.PI, ...WORK_YAW,
  lie: 0, lieSide: 0, sleep: 0, sleepSide: 0,
};

/** Os dois lados do corpo: +1 é o esquerdo do Red. */
const SIDES = [1, -1] as const;

/** Nas fotos, o giro do salto vai junto. */
const photoYaw = (clip: Clip, t: number) => YAW[clip] + (clip === 'change' ? jumpSpin(t * CHANGE.seconds) : 0);

/** Converte a pose em juntas, giros e expressão. `yaw`: no jogo 3D, quem gira o Red é o caminho. */
export function solve(clip: Clip, t: number, personality: Personality, figure: FigureId, yaw = photoYaw(clip, t)): Solved {
  const b: Body = { ...FIGURES[figure], ...FACES[personality] };
  const pose = ACTS[clip](t, b, personality);
  const root = pose.root ?? turned([0, 0, 0]);
  const hips = mul(root, turned(pose.pelvis ?? [0, 0, 0]));
  const chest = mul(root, turned(pose.chest ?? [0, 0, 0]));
  const head = mul(root, turned(pose.head ?? [0, 0, 0]));
  // A coluna se curva em três partes: a bacia, a cintura, que fica no meio do caminho, e as costas.
  const spine = mul(root, turned(between(pose.pelvis ?? [0, 0, 0], pose.chest ?? [0, 0, 0], 0.5)));
  const [low, high] = SPINE_BENDS;
  const spineAt = add(pose.hip, apply(hips, [0, SPINE * low, 0]));
  const chestAt = add(add(spineAt, apply(spine, [0, SPINE * (high - low), 0])), apply(chest, [0, SPINE * (1 - high), 0]));
  const neckAt = add(chestAt, apply(chest, [0, NECK, 0]));
  const neckTurn = mul(root, turned(between(pose.chest ?? [0, 0, 0], pose.head ?? [0, 0, 0], 0.5)));
  const headAt = add(neckAt, add(apply(neckTurn, [0, HEAD * 0.45, 0.35]), apply(head, [0, HEAD * 0.55, 0.25])));
  const joints: Vec3[] = [pose.hip, chestAt, neckAt];
  const collars: Mat3[] = [];

  SIDES.forEach((side, i) => {
    const { swing, out, bend: fold, turn = 0, to, reach = 0, elbow: [outward, up, front] = ELBOW } = pose.arms[i]!;
    const [collar, rest] = [collarOf(b), shoulderOf(b)].map(([x, y, z]): Vec3 => [side * x, y, z]) as [Vec3, Vec3];
    // O ombro não é fixo: a clavícula sobe quando o braço passa da horizontal, e avança com ele.
    const hanging = apply(mul(rotX(-swing), rotZ(side * out)), [0, -1, 0]);
    const toward = to ? unit(undo(chest, sub(to, add(chestAt, apply(chest, rest))))) : hanging;
    const [, along, ahead] = between(hanging, toward, reach);
    const raise = 0.45 * smooth(along, -0.75, 1) ** 1.4;
    const girdle = mul(rotY(-side * 0.26 * ahead), rotZ(side * raise));
    collars.push(mul(chest, girdle));
    const shoulder = add(chestAt, apply(chest, add(collar, apply(girdle, sub(rest, collar)))));
    // O braço pende do ombro: gira para a frente e se abre. O antebraço continua, dobrado.
    const upper = mul(chest, mul(rotX(-swing), rotZ(side * out)));
    const elbow = add(shoulder, apply(upper, [0, -ARM, 0]));
    const hand = add(elbow, apply(mul(upper, mul(rotY(-side * turn), rotX(-fold))), [0, -ARM, 0]));
    if (!to || reach === 0) joints.push(shoulder, elbow, hand);
    else {
      const goal = between(hand, to, reach);
      const line = sub(goal, shoulder);
      const wrist = add(shoulder, scale(line, Math.min(1, (ARM * 2 - 0.1) / Math.hypot(...line))));
      const drop = apply(root, [side * outward, up, front]);
      joints.push(shoulder, bend(shoulder, wrist, ARM, between(unit(sub(elbow, shoulder)), unit(drop), reach)), wrist);
    }
  });
  SIDES.forEach((side, i) => {
    const [tx, ty, tz] = thighOf(b);
    const thigh = add(pose.hip, apply(hips, [side * tx, ty, tz]));
    const line = sub(pose.feet[i]!.at, thigh);
    // Perna curta demais para o alvo: o pé sai do lugar, em vez de a malha esticar.
    const ankle = add(thigh, scale(line, Math.min(1, (legOf(b) - 0.02) / Math.hypot(...line))));
    joints.push(thigh, bend(thigh, ankle, legOf(b) / 2, pose.knees?.[i] ?? [side * 0.12, 0, 1]), ankle);
  });

  const turn = rotY(yaw);
  const footing = mul(turn, pose.footing ?? rotY(0));
  /** `extra`: o quanto os dedos dobram além do pé. */
  const footTurn = (i: 0 | 1, extra = 0) => {
    const { pitch, out = 0 } = pose.feet[i];
    return mul(footing, mul(rotY(SIDES[i] * out), rotX(-pitch - extra)));
  };
  return {
    food: !!pose.food, board: pose.board, tool: pose.tool, foodAt: pose.foodAt,
    joints: joints.map((point) => apply(turn, point)),
    body: turn, hips: mul(turn, hips), spine: mul(turn, spine), chest: mul(turn, chest), neck: mul(turn, neckTurn), head: mul(turn, head),
    headAt: apply(turn, headAt), spineAt: apply(turn, spineAt),
    collars: [mul(turn, collars[0]!), mul(turn, collars[1]!)],
    feet: [footTurn(0), footTurn(1)],
    toes: [footTurn(0, pose.feet[0].toes), footTurn(1, pose.feet[1].toes)],
    wrists: [pose.arms[0].wrist ?? [0, 0], pose.arms[1].wrist ?? [0, 0]],
    breath: pose.breath ?? 0,
    eyeOpen: pose.eyeOpen ?? b.eye, smile: pose.smile ?? b.smile, mouthOpen: pose.mouthOpen ?? 0, gaze: pose.gaze ?? [0.05, 0],
  };
}
