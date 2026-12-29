// Esqueleto e atuação dos Reds.
// Espaço do corpo: x = lado, y = altura, z = frente. O chão fica em y = 0.
// Cada pose diz onde ficam quadril, pés e mãos; joelhos e cotovelos são calculados.

import type { HairStyle, Personality } from '../sim/types.ts';
import type { Build, Gender } from '../sim/wardrobe.ts';
import { BUNK } from '../sim/furniture.ts';
import {
  CHARACTER_SCALE, CLIPS, lieFall, lieRoll, lieSeat, lieSwing, RUNG, smooth, STANCE, STEP_REACH,
  type Clip,
} from './characters.ts';

export type Vec3 = [number, number, number];
export type Mat3 = [Vec3, Vec3, Vec3];

/** Medidas do corpo, sem a cabeça. Larguras são metade da largura total. */
export interface Figure {
  hipY: number; torso: number; chest: number; waist: number; hip: number;
  belly: number; bust: number; arm: number; leg: number; neck: number;
}
/** O que a personalidade muda no rosto. */
export interface Face {
  kind: number; head: Vec3; jaw: number; browY: number; browTilt: number; smile: number; eye: number;
}
/** `x`: desvio para o lado, a partir de onde a perna nasce. */
interface Foot { x?: number; y: number; z: number; pitch: number }
/** Braço solto: ângulo para a frente, dobra do cotovelo e abertura para o lado, em radianos. */
interface Arm { swing: number; bend: number; out: number }
interface Pose {
  yaw: number; hip: Vec3; lean: [number, number]; feet: [Foot, Foot]; hands: [Vec3, Vec3];
  head: Vec3; gaze?: [number, number]; food?: boolean; mouthOpen?: number; eyeOpen?: number;
  smile?: number; breath?: number;
  /** No lugar de `hands`: os braços pendem do ombro. */
  arms?: [Arm, Arm];
  /** Giro e inclinação da bacia; giro dos ombros. Em relação ao corpo. */
  pelvis?: [turn: number, roll: number];
  twist?: number;
  /** Quanto os pés se aproximam do meio, em parte da largura da bacia. */
  narrow?: number;
  /** Quanto o corpo tomba de costas, em radianos, em volta do quadril. */
  recline?: number;
  /** Dobra os joelhos para cima, e não para a frente. */
  kneeUp?: number;
}
export interface Solved {
  sleep: boolean; food: boolean;
  /** quadril, peito, pescoço, 2x (ombro, cotovelo, mão), 2x (coxa, joelho, tornozelo), 2 pontas do pé */
  joints: Vec3[];
  body: Mat3; hips: Mat3; chest: Mat3; head: Mat3; headAt: Vec3;
  breath: number; eyeOpen: number; smile: number; mouthOpen: number; gaze: [number, number];
}

const TAU = Math.PI * 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export type FigureId = `${Gender}-${Build}`;
export const figureOf = ({ gender, build }: { gender: Gender; build: Build }): FigureId => `${gender}-${build}`;

/**
 * Os corpos, com proporção de adulto: perto de 7 cabeças de altura. As skins são pintadas sobre um
 * molde comum aos 6; mudar uma medida pede "npm run bake:models".
 */
export const FIGURES: Record<FigureId, Figure> = {
  'male-athletic': { hipY: 32.5, torso: 16, chest: 5.9, waist: 4.5, hip: 4.9, belly: 0, bust: 0, arm: 1.75, leg: 2.6, neck: 2.05 },
  'male-slim': { hipY: 32.5, torso: 16, chest: 5, waist: 3.9, hip: 4.4, belly: 0, bust: 0, arm: 1.35, leg: 2.1, neck: 1.8 },
  'male-heavy': { hipY: 32, torso: 16, chest: 6.3, waist: 6.4, hip: 6.1, belly: 5, bust: 0.35, arm: 2.05, leg: 3, neck: 2.3 },
  'female-athletic': { hipY: 32, torso: 14.8, chest: 4.9, waist: 3.6, hip: 5.2, belly: 0, bust: 0.8, arm: 1.35, leg: 2.5, neck: 1.65 },
  'female-slim': { hipY: 32, torso: 14.8, chest: 4.3, waist: 3.1, hip: 4.6, belly: 0, bust: 0.55, arm: 1.1, leg: 2, neck: 1.5 },
  'female-heavy': { hipY: 31.5, torso: 14.8, chest: 5.6, waist: 5.7, hip: 6.7, belly: 3.4, bust: 1.05, arm: 1.85, leg: 3.15, neck: 1.9 },
};
export const FIGURE_IDS = Object.keys(FIGURES) as FigureId[];

/** O rosto e a postura dizem a personalidade; o corpo, não. */
export const FACES: Record<Personality, Face> = {
  glutton: { kind: 0, head: [0.385, 0.395, 0.395], jaw: 0.8, browY: 4.3, browTilt: -0.4, smile: 0.8, eye: 0.95 },
  lazy: { kind: 1, head: [0.37, 0.4, 0.39], jaw: 0, browY: 4, browTilt: -0.7, smile: 0.1, eye: 0.6 },
  social: { kind: 2, head: [0.37, 0.395, 0.385], jaw: -0.3, browY: 4.5, browTilt: -0.2, smile: 1.2, eye: 1 },
  grumpy: { kind: 3, head: [0.38, 0.39, 0.39], jaw: 0.9, browY: 3.5, browTilt: 1.1, smile: -1, eye: 0.8 },
};
type Body = Figure & Face;
/** Comprimento do braço e do antebraço, e do tornozelo à ponta do pé. */
export const ARM = 9.4;
export const FOOT = 5.2;
/** Da coxa ao tornozelo. Pouco mais que a distância em pé: o joelho fica quase reto. */
export const legOf = (b: Figure) => b.hipY - 4.3;
/** Do pescoço ao meio da cabeça. */
export const HEAD_ABOVE = 4.7;
/** Do peito à base do pescoço, e do peito ao ombro, para o lado. */
export const NECK_ABOVE = 5.2;
export const shoulderOf = (b: Figure) => b.chest + 0.9;
/** Do meio do corpo ao tornozelo, em pé. */
export const footOf = (b: Figure) => b.hip * 0.52 + 0.3;
/** Altura do tornozelo, com o pé no chão. */
export const ANKLE = 3.6;

export const HAIRS: Record<HairStyle, number> = { short: 0, long: 1, curly: 2, bun: 3 };

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a: Vec3, by: number): Vec3 => [a[0] * by, a[1] * by, a[2] * by];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Cinemática inversa: acha a dobra do membro, puxada para o lado de `pole`. */
function bend(from: Vec3, to: Vec3, length: number, pole: Vec3): Vec3 {
  const d = sub(to, from);
  const size = Math.max(0.01, Math.hypot(...d));
  const axis = scale(d, 1 / size);
  const side = sub(pole, scale(axis, dot(pole, axis)));
  const height = Math.sqrt(Math.max(0, length * length - (size * size) / 4));
  return add(add(from, scale(d, 0.5)), scale(side, height / Math.max(0.01, Math.hypot(...side))));
}

const rotX = (a: number): Mat3 => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
const rotY = (a: number): Mat3 => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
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

/** Giro do corpo nas fotos de quem anda: quase de lado, com um pouco do rosto. */
const WALK_YAW = 1.25;

type PoseFunction = (t: number, b: Body, name: Personality, model: boolean) => Pose;

/** Jeito de andar: balanço dos braços, altura do passo, inclinação do tronco e queixo. */
const GAIT: Record<Personality, { swing: number; lift: number; lean: number; nod: number; bounce: number }> = {
  glutton: { swing: 0.36, lift: 2.4, lean: -0.6, nod: 0, bounce: 0.9 },
  lazy: { swing: 0.26, lift: 1.7, lean: 2.4, nod: 0.2, bounce: 0.8 },
  social: { swing: 0.56, lift: 3, lean: 0.5, nod: -0.05, bounce: 1.1 },
  grumpy: { swing: 0.42, lift: 2.6, lean: 2, nod: 0.12, bounce: 1 },
};

/** Do tornozelo ao calcanhar e à bola do pé, no chão: é sobre eles que o pé rola. */
const HEEL = -1.5;
const BALL = 3.4;
/** Ângulo do pé ao tocar o chão, com o calcanhar, e ao sair, com a ponta. */
const STRIKE = 0.32;
const PUSH = -0.8;

/** Tornozelo de um pé apoiado em `ground`, rolando sobre o calcanhar ou sobre a ponta. */
function rolling(ground: number, pitch: number): [z: number, y: number] {
  const pivot = pitch > 0 ? HEEL : BALL;
  const [cos, sin] = [Math.cos(pitch), Math.sin(pitch)];
  return [ground + pivot - pivot * cos - ANKLE * sin, ANKLE * cos - pivot * sin];
}

/**
 * Um pé ao longo do ciclo: toca com o calcanhar, assenta, sai pela ponta e volta por cima. No
 * chão, recua na mesma velocidade em que o corpo avança: por isso não patina.
 */
function stride(phase: number, reach: number, lift: number): Foot {
  const p = ((phase % 1) + 1) % 1;
  let [z, y, pitch] = [0, 0, 0];
  if (p < STANCE) {
    pitch = STRIKE * (1 - smooth(p, 0, 0.1)) + PUSH * smooth(p, 0.42, STANCE + 0.06);
    [z, y] = rolling(reach - (p / STANCE) * reach * 2, pitch);
  } else {
    const s = (p - STANCE) / (1 - STANCE);
    const leaving = PUSH * smooth(STANCE, 0.42, STANCE + 0.06);
    const [from, to] = [rolling(-reach, leaving), rolling(reach, STRIKE)];
    // O calcanhar sobe logo que o pé sai; no meio, ele passa rente ao chão.
    pitch = mix(leaving, STRIKE, smooth(s, 0.05, 0.8));
    z = mix(from[0], to[0], smooth(s, -0.12, 1.02));
    y = mix(from[1], to[1], s) + Math.sin(Math.PI * s ** 0.7) * lift;
  }
  return { z, y: y - ANKLE - Math.max(0, -pitch) * 2, pitch };
}

function walk(t: number, b: Body, name: Personality, model: boolean, yaw = WALK_YAW): Pose {
  const gait = GAIT[name];
  const reach = STEP_REACH;
  // O pé esquerdo toca o chão em t = 0: a perna esquerda está à frente, e o braço direito também.
  const ahead = Math.cos(t * TAU);
  const onLeft = Math.sin((t - 0.04) * TAU);
  const heavy = Math.max(0, b.hip - 5) + b.belly * 0.15;
  const arm = (swing: number): Arm => ({
    swing: swing * gait.swing * 0.8 + 0.02,
    // O cotovelo dobra quando a mão vai à frente, e quase estica atrás.
    bend: 0.2 + 0.24 * gait.swing * (1 + swing),
    out: 0.1 + heavy * 0.09,
  });
  return {
    yaw,
    // Mais alto com a perna de apoio reta, e mais baixo com os dois pés no chão.
    hip: [onLeft * (0.7 + heavy * 0.4), b.hipY - 0.95 + Math.cos((t - 0.29) * 2 * TAU) * 0.62 * gait.bounce, 0],
    lean: [-onLeft * 0.35, gait.lean],
    // A bacia acompanha a perna da frente e cai para o lado sem apoio; os ombros fazem o contrário.
    pelvis: [-ahead * 0.13, onLeft * (b.bust > 0.4 ? 0.1 : 0.055)],
    twist: ahead * 0.15,
    narrow: 0.35 - heavy * 0.1,
    feet: [stride(t, reach, gait.lift), stride(t + 0.5, reach, gait.lift)],
    hands: [[0, 0, 0], [0, 0, 0]],
    arms: [arm(-ahead), arm(ahead)],
    head: [gait.nod - Math.cos((t - 0.3) * 2 * TAU) * 0.02, model ? 0 : -0.35, onLeft * 0.02],
  };
}

/** De costas e de frente, com um leve ângulo para não parecer um recorte de papel. */
const away: PoseFunction = (t, b, name, model) => walk(t, b, name, model, Math.PI - 0.22);
const toward: PoseFunction = (t, b, name, model) => walk(t, b, name, model, 0.2);

/** Parado no elevador: peso em uma perna, respira e olha para os lados. */
function ride(t: number, b: Body, name: Personality): Pose {
  const wave = Math.sin(t * TAU);
  const heavy = Math.max(0, b.hip - 5) + b.belly * 0.15;
  const arm = (bend: number): Arm => ({ swing: 0.03 + wave * 0.02, bend, out: 0.12 + heavy * 0.09 });
  return {
    yaw: 0.35,
    hip: [1 + wave * 0.25, b.hipY - 0.35, 0],
    lean: [-0.8, name === 'lazy' ? 2 : 0.2],
    pelvis: [0.05, 0.075],
    twist: -0.05,
    feet: [{ y: 0, z: -0.6, pitch: 0 }, { y: 0, z: 1.6, pitch: 0, x: -0.7 }],
    hands: [[0, 0, 0], [0, 0, 0]],
    arms: [arm(0.22), arm(0.34)],
    head: [name === 'lazy' ? 0.16 : -0.02, wave * 0.22, wave * 0.03],
    gaze: [wave * 0.3, 0.05],
    breath: wave * 0.35,
  };
}

function eat(t: number, b: Body): Pose {
  const raise = t < 0.5 ? Math.sin((t / 0.5) * Math.PI) ** 0.7 : 0;
  const chewing = t >= 0.5;
  const chew = chewing ? Math.abs(Math.sin(t * 2 * TAU)) : 0;
  return {
    yaw: 0.6,
    hip: [0, b.hipY, 0],
    lean: [0, 0.5 + raise * 1.4],
    feet: [{ y: 0, z: 0, pitch: 0 }, { y: 0, z: 0, pitch: 0 }],
    // As duas mãos seguram o hambúrguer, à frente do corpo.
    hands: [[-3.2, -5 + raise * 9.6, 7.4], [-3.2, -5 + raise * 9.6, 7.4]],
    head: [raise * 0.16 - chew * 0.04, 0, chew * 0.05],
    food: true,
    mouthOpen: raise > 0.45 ? 1 : chew * 0.25,
    eyeOpen: chewing ? 0.05 : undefined,
    gaze: [0, -0.3],
  };
}

function dance(t: number, b: Body, name: Personality): Pose {
  const wave = Math.sin(t * TAU);
  const beat = Math.abs(wave);
  if (name === 'grumpy') {
    // Ranzinza não dança: braços cruzados e o pé batendo no ritmo.
    return {
      yaw: 0.35,
      hip: [0, b.hipY, 0],
      lean: [0, 0],
      feet: [{ y: 0, z: 0, pitch: beat * 0.5 }, { y: 0, z: 0, pitch: 0 }],
      hands: [[-9.5, -6, 7.5], [-9.5, -8, 6]],
      head: [0.08, wave * 0.12, 0],
      gaze: [wave * 0.3, 0],
    };
  }
  const low = name === 'lazy' ? 0.45 : 1;
  return {
    yaw: 0.25 + wave * 0.18,
    hip: [wave * 3.2, b.hipY - 2.6 + beat * 2, 0],
    pelvis: [0, wave * 0.14],
    lean: [-wave * 2.6, 0],
    feet: [
      { y: Math.max(0, -wave) * 4 * low, z: 1, pitch: 0 },
      { y: Math.max(0, wave) * 4 * low, z: 1, pitch: 0 },
    ],
    hands: [[7.5, (2 + wave * 11) * low - (1 - low) * 8, 5], [7.5, (2 - wave * 11) * low - (1 - low) * 8, 5]],
    head: [0, 0, wave * 0.16],
    mouthOpen: name === 'lazy' ? 0 : 0.75,
    smile: name === 'lazy' ? 0.6 : 1.1,
  };
}


/** Altura do colchão, em unidades do Red. */
const MATTRESS = BUNK.height / CHARACTER_SCALE;

/** Quanto se tomba: um pouco menos que um quarto de volta, porque o travesseiro ergue a cabeça. */
const RECLINE = 1.36;

/**
 * De costas para a cama, apoia as mãos, senta na ponta, boceja, estica as pernas sobre o
 * colchão e deita de costas, com as solas dos pés viradas para o vidro.
 */
function lie(t: number, b: Body): Pose {
  // O último quadro da folha já é deitado por completo.
  const k = Math.min(1, (t * CLIPS.lie.length) / (CLIPS.lie.length - 1));
  const [seat, swing, fall] = [lieSeat(k), lieSwing(k), lieFall(k)];
  const hip = mix(b.hipY, b.hip + 0.5, seat);
  const brace = smooth(k, 0.04, 0.18) * (1 - smooth(k, 0.42, 0.5));
  const yawn = Math.sin(Math.min(1, Math.max(0, (k - 0.42) / 0.26)) * Math.PI);
  // Inclina para a frente enquanto os braços empurram o corpo para cima.
  const push = Math.sin(smooth(k, 0.06, 0.42) * Math.PI);
  // Os pés ficam no chão até onde a perna alcança; depois balançam na ponta da cama.
  const planted = Math.max(-MATTRESS * seat, hip - b.hipY - 3);
  const dangle = smooth(k, 0.33, 0.47);
  // Sentado, a coxa fica deitada na cama e a canela pende.
  const half = legOf(b) / 2;
  // Por fim, vão para cima do colchão e não saem mais do lugar. Como a pose gira inteira com o
  // tombo, aqui se desfaz esse giro.
  const recline = fall * RECLINE;
  const [cos, sin] = [Math.cos(recline), Math.sin(recline)];
  const [down, out] = [3.4 - hip, legOf(b) - 0.3];
  const foot = {
    y: mix(mix(planted, hip - half - 3, dangle), hip + cos * down - sin * out - 3.6, swing),
    z: mix(mix(0, half * 0.95, seat), sin * down + cos * out, swing),
    pitch: mix(mix(0, -0.25, seat), 1.42 - recline, swing),
  };
  // Mãos no colchão, atrás do quadril: a cama "desce" em relação ao corpo que sobe.
  const palm = MATTRESS * (1 - seat) + 2 - (hip + b.torso - 1);
  const hand = (rest: Vec3): Vec3 => [
    mix(rest[0], 3, brace), mix(rest[1], palm, brace), mix(rest[2], -8, brace),
  ];
  const calm: Vec3 = [3, -14.5, 7 - fall * 4];
  return {
    yaw: 0,
    hip: [0, hip, 0],
    recline,
    kneeUp: swing * (1 - fall),
    lean: [0, 1 + push * 3.5],
    feet: [foot, { ...foot, z: foot.z + 1.5 * seat * (1 - swing) }],
    // Uma das mãos vai à boca no bocejo.
    hands: [hand(calm), hand([mix(calm[0], -5.5, yawn), mix(calm[1], 5.5, yawn), mix(calm[2], 7, yawn)])],
    head: [mix(0.05, -0.1, yawn) + push * 0.12, 0, 0],
    mouthOpen: yawn * 0.9,
    eyeOpen: mix(b.eye, 0, smooth(k, 0.3, 0.85)),
  };
}

/**
 * O mesmo começo, mas termina de ladinho, como em uma conchinha sozinho: joelhos dobrados, uma
 * mão embaixo do rosto e a outra junto ao peito.
 */
function lieSide(t: number, b: Body): Pose {
  const back = lie(t, b);
  const k = Math.min(1, (t * CLIPS.lie.length) / (CLIPS.lie.length - 1));
  const roll = lieRoll(k);
  const hip = back.hip[1] + roll * 3.6;
  const leg = legOf(b);
  // A perna de cima dobra um pouco mais que a de baixo.
  const curl = (foot: Foot, bent: number): Foot => ({
    y: mix(foot.y, hip - 4.6 - leg * bent, roll),
    z: mix(foot.z, 1, roll),
    pitch: mix(foot.pitch, -0.35, roll),
  });
  const hand = (from: Vec3, to: Vec3): Vec3 => [0, 1, 2].map((i) => mix(from[i]!, to[i]!, roll)) as Vec3;
  return {
    ...back,
    yaw: roll * 1.45,
    // Os joelhos avançam para um lado: recua o quadril para o corpo ficar no meio da cama.
    hip: [-4.5 * roll, hip, 0],
    kneeUp: back.kneeUp! * (1 - roll),
    lean: [0, back.lean[1] + roll * 1.5],
    // O pé de baixo sobe um pouco, senão afundaria no colchão.
    feet: [{ ...curl(back.feet[0], 0.66), x: -2 * roll }, curl(back.feet[1], 0.56)],
    hands: [hand(back.hands[0], [-4, 6.5, 5.5]), hand(back.hands[1], [-4, -3, 9])],
    head: [back.head[0] + roll * 0.16, 0, 0],
  };
}

const asleep = (pose: Pose, t: number, name: Personality): Pose => {
  const breath = Math.sin(t * TAU);
  return {
    ...pose, breath, eyeOpen: 0, smile: name === 'grumpy' ? -0.8 : 0.5, mouthOpen: Math.max(0, breath) * 0.55,
  };
};

/** Deitado, de olhos fechados e boca que abre e fecha com a respiração. */
const sleep: PoseFunction = (t, b, name) => asleep(lie(1, b), t, name);
const sleepSide: PoseFunction = (t, b, name) => asleep(lieSide(1, b), t, name);

/**
 * Escada do beliche. Enquanto o corpo sobe, o pé de apoio desce em relação a ele na mesma medida:
 * assim fica parado no degrau. Pés e mãos se alternam, em cruz.
 */
function climb(t: number, b: Body): Pose {
  const step = RUNG / CHARACTER_SCALE;
  /** Altura em relação ao corpo: um degrau acima no começo do apoio, e zero no fim. */
  const grip = (phase: number) => {
    const p = ((phase % 1) + 1) % 1;
    return p < 0.5 ? step * (1 - p * 2) : step * smooth(p, 0.5, 1);
  };
  /** Fora do apoio, afasta-se da escada para passar pelo degrau. */
  const clear = (phase: number) => {
    const p = ((phase % 1) + 1) % 1;
    return p < 0.5 ? 0 : Math.sin((p - 0.5) * TAU);
  };
  const foot = (phase: number): Foot => ({ y: grip(phase), z: 3 - clear(phase) * 3, pitch: 0 });
  const hand = (phase: number): Vec3 => [1.5, grip(phase), 9.5 - clear(phase) * 2];
  return {
    yaw: Math.PI - 0.16,
    hip: [Math.sin(t * TAU) * 1.2, b.hipY + 0.5, -1.5],
    lean: [0, 1.5],
    feet: [foot(t), foot(t + 0.5)],
    hands: [hand(t + 0.5), hand(t)],
    head: [-0.2, 0, 0],
  };
}

const POSES: Record<Clip, PoseFunction> = {
  walk, away, toward, ride, eat, dance, lie, sleep, climb, lieSide, sleepSide,
};

/** Os dois lados do corpo: +1 é o esquerdo do Red. */
const SIDES = [1, -1] as const;

/**
 * Converte a pose em juntas, giros e expressão do rosto. Com `yaw`, troca a direção
 * original da pose: no jogo 3D quem gira o Red é o caminho.
 */
export function solve(
  clip: Clip, t: number, personality: Personality, figure: FigureId, yaw?: number,
): Solved {
  const b: Body = { ...FIGURES[figure], ...FACES[personality] };
  const pose = POSES[clip](t, b, personality, yaw !== undefined);
  const turn = mul(rotX(-(pose.recline ?? 0)), rotY(yaw ?? pose.yaw));
  const { hip, lean } = pose;
  const hips = mul(rotY(pose.pelvis?.[0] ?? 0), rotZ(pose.pelvis?.[1] ?? 0));
  // O tronco se inclina para onde o peito vai.
  const spine = b.torso - 3;
  const torso = mul(rotY(pose.twist ?? 0), mul(rotX(lean[1] / spine), rotZ(-lean[0] / spine)));
  const chest: Vec3 = [hip[0] + lean[0], hip[1] + spine, hip[2] + lean[1]];
  const neck = add(chest, apply(torso, [0, NECK_ABOVE, 0.3]));
  const head: Vec3 = [neck[0], neck[1] + HEAD_ABOVE, neck[2] + 0.6 + Math.max(0, lean[1]) * 0.2];
  const joints: Vec3[] = [hip, chest, neck];
  const toes: Vec3[] = [];

  SIDES.forEach((side, i) => {
    const shoulder = add(chest, apply(torso, [side * shoulderOf(b), 2, 0]));
    const arm = pose.arms?.[i];
    if (arm) {
      const { swing, bend: fold, out } = arm;
      const along = (angle: number, open: number): Vec3 => scale(
        [side * Math.sin(open), -Math.cos(angle) * Math.cos(open), Math.sin(angle) * Math.cos(open)], ARM,
      );
      const elbow = add(shoulder, along(swing, out));
      joints.push(shoulder, elbow, add(elbow, along(swing + fold, out * 0.3)));
      return;
    }
    const [out, up, forward] = pose.hands[i]!;
    let hand: Vec3;
    if (pose.food) {
      hand = [side * 2.6, chest[1] + 2 + up, chest[2] + forward + b.belly * 0.2];
    } else {
      // O braço só estica até onde alcança.
      const reach: Vec3 = [side * out, up, forward];
      hand = add(shoulder, scale(reach, Math.min(1, (ARM * 2 - 0.2) / Math.hypot(...reach))));
    }
    const pole: Vec3 = pose.food || clip === 'climb' ? [side * 0.5, -1, -0.2] : clip === 'dance' ? [side, -0.8, -0.2] : [side * 0.7, -0.4, -1];
    joints.push(shoulder, bend(shoulder, hand, ARM, pole), hand);
  });
  SIDES.forEach((side, i) => {
    const foot = pose.feet[i]!;
    const wide = b.hip * 0.52;
    const top = add(hip, apply(hips, [side * wide, -1, 0]));
    const ankle: Vec3 = [
      side * (wide * (1 - (pose.narrow ?? 0)) + (clip === 'dance' ? 1.6 : 0.3)) + (foot.x ?? 0),
      foot.y + ANKLE + Math.max(0, -foot.pitch) * 2, foot.z,
    ];
    joints.push(top, bend(top, ankle, legOf(b) / 2, [side * (clip === 'climb' ? 1.4 : 0.15), (pose.kneeUp ?? 0) * 4, 1]), ankle);
    toes.push(add(ankle, [side * 0.9, -1.6 + Math.sin(foot.pitch) * FOOT, Math.cos(foot.pitch) * FOOT]));
  });
  joints.push(...toes);

  // Tombar gira em volta do quadril; o resto gira em volta do centro.
  const place = (point: Vec3): Vec3 => (pose.recline === undefined
    ? apply(turn, point) : add(apply(turn, sub(point, hip)), hip));

  const [nod, look, tilt] = pose.head;
  return {
    sleep: clip === 'sleep' || clip === 'sleepSide', food: !!pose.food,
    joints: joints.map(place),
    body: turn, hips: mul(turn, hips), chest: mul(turn, torso),
    // Com o giro dado pelo jogo, o olhar segue o corpo.
    head: mul(turn, mul(rotY(yaw === undefined ? look : 0), mul(rotX(nod), rotZ(-tilt)))),
    headAt: place(head),
    breath: pose.breath ?? 0,
    eyeOpen: pose.eyeOpen ?? b.eye,
    smile: pose.smile ?? b.smile,
    mouthOpen: pose.mouthOpen ?? 0,
    gaze: pose.gaze ?? [0.05, 0],
  };
}
