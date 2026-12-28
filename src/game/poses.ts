// Esqueleto e atuação dos bonecos.
// Espaço do corpo: x = lado, y = altura, z = frente. O chão fica em y = 0.
// Cada pose diz onde ficam quadril, pés e mãos; joelhos e cotovelos são calculados.

import type { HairStyle, Personality } from '../sim/types.ts';
import { BEDS } from '../sim/map.ts';
import {
  CHARACTER_SCALE, CLIPS, LIE_ROLL, LIE_SHIFT, lieFall, lieSeat, lieSwing, smooth, STANCE, STEP_REACH,
  type Clip,
} from './characters.ts';

export type Vec3 = [number, number, number];
export type Mat3 = [Vec3, Vec3, Vec3];

export interface Body {
  kind: number; hipY: number; torso: number; chest: number; hip: number; belly: number;
  arm: number; leg: number; head: Vec3; jaw: number; browY: number; browTilt: number;
  smile: number; eye: number;
}
interface Foot { y: number; z: number; pitch: number }
interface Pose {
  yaw: number; hip: Vec3; lean: [number, number]; feet: [Foot, Foot]; hands: [Vec3, Vec3];
  head: Vec3; gaze?: [number, number]; food?: boolean; mouthOpen?: number; eyeOpen?: number;
  smile?: number; roll?: number;
}
export interface Solved {
  sleep: boolean; food: boolean; shadow: boolean;
  /** quadril, peito, pescoço, 2x (ombro, cotovelo, mão), 2x (coxa, joelho, tornozelo), 2 pontas do pé */
  joints: Vec3[];
  body: Mat3; head: Mat3; uHeadPos: Vec3;
  uBreath: number; uEyeOpen: number; uSmile: number; uMouthOpen: number; uGaze: [number, number];
  uKind: number; uHair: number; uChest: number; uHip: number; uBelly: number; uArm: number;
  uLeg: number; uJaw: number; uHeadScale: Vec3; uBrowY: number; uBrowTilt: number;
}

const TAU = Math.PI * 2;

/** Silhueta de cada personalidade: é ela que faz o boneco ser reconhecido de longe. */
export const BODIES: Record<Personality, Body> = {
  glutton: { kind: 0, hipY: 18, torso: 15, chest: 7.6, hip: 9.6, belly: 13, arm: 2.5, leg: 3.4, head: [1.04, 0.96, 1], jaw: 2.2, browY: 7.6, browTilt: -0.5, smile: 0.8, eye: 0.95 },
  lazy: { kind: 1, hipY: 18.5, torso: 15.5, chest: 6.4, hip: 7.6, belly: 4, arm: 2.3, leg: 2.9, head: [0.98, 1.02, 1], jaw: 0.4, browY: 7.2, browTilt: -0.9, smile: 0.1, eye: 0.52 },
  social: { kind: 2, hipY: 21.5, torso: 15, chest: 6, hip: 5.8, belly: 0, arm: 2, leg: 2.6, head: [0.95, 1.01, 0.98], jaw: -0.3, browY: 8.2, browTilt: -0.3, smile: 1.2, eye: 1 },
  grumpy: { kind: 3, hipY: 15, torso: 17, chest: 9, hip: 7.4, belly: 3, arm: 2.9, leg: 3.2, head: [1.03, 0.94, 1], jaw: 2.8, browY: 5.9, browTilt: 1.5, smile: -1.1, eye: 0.72 },
};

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

/** Giro do corpo ao andar: três quartos, para mostrar rosto e passada juntos. */
const WALK_YAW = 0.95;

type PoseFunction = (t: number, b: Body, name: Personality) => Pose;

function walk(t: number, b: Body, name: Personality, yaw = WALK_YAW): Pose {
  // De lado, a passada aparece inclinada: compensa para o pé não patinar.
  const reach = STEP_REACH / (yaw === WALK_YAW ? Math.sin(yaw) : 1);
  const foot = (phase: number): Foot => {
    const p = ((phase % 1) + 1) % 1;
    if (p < STANCE) return { z: reach - (p / STANCE) * reach * 2, y: 0, pitch: p < 0.08 ? 0.35 : 0 };
    const s = (p - STANCE) / (1 - STANCE);
    return { z: -reach * Math.cos(s * Math.PI), y: Math.sin(s * Math.PI) * 5, pitch: s < 0.5 ? -0.7 * (1 - s) : 0.3 };
  };
  const swing = Math.cos(t * TAU) * { glutton: 8, lazy: 4, social: 12, grumpy: 7 }[name];
  const lean = { glutton: -1, lazy: 4, social: 0.8, grumpy: 2.6 }[name];
  const sway = Math.sin((t - 0.05) * TAU) * (name === 'glutton' ? 1.8 : 0.9);
  return {
    yaw,
    hip: [sway, b.hipY - 1.6 + Math.cos((t - 0.05) * 2 * TAU) * 0.8, 0],
    lean: [0, lean],
    feet: [foot(t), foot(t + 0.5)],
    hands: [[3.5, -13, -swing + 2], [3.5, -13, swing + 2]],
    head: [name === 'lazy' ? 0.24 : name === 'grumpy' ? 0.1 : 0.02, -0.25, sway * 0.04],
  };
}

/** De costas e de frente, com um leve ângulo para não parecer um recorte de papel. */
const away: PoseFunction = (t, b, name) => walk(t, b, name, Math.PI - 0.22);
const toward: PoseFunction = (t, b, name) => walk(t, b, name, 0.2);

/** Parado no elevador: respira, balança de leve e olha para os lados. */
function ride(t: number, b: Body, name: Personality): Pose {
  const wave = Math.sin(t * TAU);
  return {
    yaw: 0.35,
    hip: [wave * 0.5, b.hipY - 0.2, 0],
    lean: [wave * 0.3, name === 'lazy' ? 3 : 0.4],
    feet: [{ y: 0, z: 0, pitch: 0 }, { y: 0, z: 0, pitch: 0 }],
    hands: [[3.2, -14 + wave * 0.4, 1.5], [3.2, -14 + wave * 0.4, 1.5]],
    head: [name === 'lazy' ? 0.2 : -0.06, wave * 0.22, wave * 0.03],
    gaze: [wave * 0.3, 0.12],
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
    hands: [[-3.2, -6 + raise * 7.5, 13], [-3.2, -6 + raise * 7.5, 13]],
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
      hands: [[-13, -5, 10], [-13, -7.5, 9]],
      head: [0.08, wave * 0.12, 0],
      gaze: [wave * 0.3, 0],
    };
  }
  const low = name === 'lazy' ? 0.45 : 1;
  return {
    yaw: 0.25 + wave * 0.18,
    hip: [wave * 3.2, b.hipY - 2.6 + beat * 2, 0],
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

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Altura do colchão, em unidades do boneco. */
const MATTRESS = BEDS.height / CHARACTER_SCALE;

/** De costas para a cama, apoia as mãos, senta na beirada, boceja, puxa as pernas e deita. */
function lie(t: number, b: Body): Pose {
  // O último quadro da folha já é deitado por completo.
  const k = Math.min(1, (t * CLIPS.lie.length) / (CLIPS.lie.length - 1));
  const [seat, swing, fall] = [lieSeat(k), lieSwing(k), lieFall(k)];
  const hip = mix(b.hipY, b.hip + 1, seat);
  const brace = smooth(k, 0.04, 0.18) * (1 - smooth(k, 0.42, 0.5));
  const yawn = Math.sin(Math.min(1, Math.max(0, (k - 0.42) / 0.26)) * Math.PI);
  // Inclina para a frente enquanto os braços empurram o corpo para cima.
  const push = Math.sin(smooth(k, 0.06, 0.42) * Math.PI);
  // Os pés ficam no chão até onde a perna alcança; depois balançam na beirada; por fim,
  // sobem na cama.
  const planted = Math.max(-MATTRESS * seat, hip - b.hipY - 3);
  const dangle = smooth(k, 0.33, 0.47);
  const foot = {
    y: mix(mix(planted, -4.5, dangle), mix(2, b.hip - 16, fall), swing),
    z: mix(mix(0, 11, seat), mix(14, 7, fall), swing),
    pitch: mix(mix(0, -0.25, seat), mix(-0.1, 0.2, fall), swing),
  };
  // Mãos no colchão, atrás do quadril: a cama "desce" em relação ao corpo que sobe.
  const palm = MATTRESS * (1 - seat) + 2 - (hip + b.torso - 1);
  const hand = (rest: Vec3): Vec3 => [
    mix(rest[0], 4.5, brace), mix(rest[1], palm, brace), mix(rest[2], -8, brace),
  ];
  return {
    yaw: 0.22,
    hip: [fall * LIE_SHIFT, hip, 0],
    roll: fall * LIE_ROLL,
    lean: [0, 1 + push * 3.5],
    feet: [foot, { ...foot, z: foot.z + 1.5 * seat }],
    // Uma das mãos vai à boca no bocejo.
    hands: [hand([4, -11, 6]), hand([mix(4, -5, yawn), mix(-11, 5, yawn), mix(6, 10, yawn)])],
    head: [mix(0.05, -0.1, yawn) + push * 0.12, 0, 0],
    mouthOpen: yawn * 0.9,
    eyeOpen: mix(b.eye, 0, smooth(k, 0.3, 0.85)),
  };
}

const POSES: Record<Exclude<Clip, 'sleep'>, PoseFunction> = {
  walk, away, toward, ride, eat, dance, lie,
};

/** Os dois lados do corpo: +1 é o esquerdo do boneco. */
const SIDES = [1, -1] as const;

/**
 * Converte a pose em juntas, giros e expressão do rosto. Com `yaw`, troca a direção
 * original da pose: no jogo 3D quem gira o boneco é o caminho.
 */
export function solve(
  clip: Clip, t: number, personality: Personality, hairStyle: HairStyle, yaw?: number,
): Solved {
  const b = BODIES[personality];
  const common = {
    uKind: b.kind, uHair: HAIRS[hairStyle], uChest: b.chest, uHip: b.hip, uBelly: b.belly,
    uArm: b.arm, uLeg: b.leg, uJaw: b.jaw, uHeadScale: b.head, uBrowY: b.browY, uBrowTilt: b.browTilt,
  };

  if (clip === 'sleep') {
    const breath = Math.sin(t * TAU);
    return {
      ...common,
      sleep: true, food: false, shadow: true,
      joints: Array.from({ length: 17 }, (): Vec3 => [0, 0, 0]),
      body: rotZ(0),
      // Deitado: o topo da cabeça aponta para a esquerda e o rosto vira para a câmera.
      head: mul(rotX(-0.55), rotZ(Math.PI / 2)),
      uHeadPos: [-15.5, 14.5, 1],
      uBreath: breath * 0.8, uEyeOpen: 0, uSmile: personality === 'grumpy' ? -0.8 : 0.5,
      uMouthOpen: Math.max(0, breath) * 0.55, uGaze: [0, 0],
    };
  }

  const pose = POSES[clip](t, b, personality);
  const turn = mul(rotZ(pose.roll ?? 0), rotY(yaw ?? pose.yaw));
  const { hip } = pose;
  const chest: Vec3 = [hip[0] + pose.lean[0], hip[1] + b.torso - 3, hip[2] + pose.lean[1]];
  const neck: Vec3 = [chest[0] + pose.lean[0] * 0.3, chest[1] + 6.5, chest[2] + pose.lean[1] * 0.4 + 0.6];
  const head: Vec3 = [neck[0], neck[1] + 9.6 * b.head[1], neck[2] + 1];
  const joints: Vec3[] = [hip, chest, neck];
  const toes: Vec3[] = [];

  SIDES.forEach((side, i) => {
    const shoulder: Vec3 = [chest[0] + side * (b.chest + 0.8), chest[1] + 2, chest[2]];
    const [out, up, forward] = pose.hands[i]!;
    const arm = 7.6;
    let hand: Vec3;
    if (pose.food) {
      hand = [side * 4.2, chest[1] + 2 + up, chest[2] + 9.5 + b.belly * 0.22];
    } else {
      // O braço só estica até onde alcança.
      const reach: Vec3 = [side * out, up, forward];
      hand = add(shoulder, scale(reach, Math.min(1, (arm * 2 - 0.2) / Math.hypot(...reach))));
    }
    const pole: Vec3 = clip === 'dance' ? [side, -0.8, -0.2] : [side * 0.7, -0.4, -1];
    joints.push(shoulder, bend(shoulder, hand, arm, pole), hand);
  });
  SIDES.forEach((side, i) => {
    const foot = pose.feet[i]!;
    const wide = b.hip * 0.52;
    const top: Vec3 = [hip[0] + side * wide, hip[1] - 1, hip[2]];
    const ankle: Vec3 = [
      side * (wide + (clip === 'dance' ? 1.6 : 0.3)) + (pose.roll === undefined ? 0 : hip[0]),
      foot.y + 3.6 + Math.max(0, -foot.pitch) * 2, foot.z,
    ];
    joints.push(top, bend(top, ankle, (b.hipY - 1.5) / 2, [side * 0.25, 0, 1]), ankle);
    toes.push(add(ankle, [side * 0.9, -1.2 + Math.sin(foot.pitch) * 4.6, Math.cos(foot.pitch) * 4.6]));
  });
  joints.push(...toes);

  // Tombar gira em volta do quadril; o resto gira em volta do centro.
  const place = (point: Vec3): Vec3 => (pose.roll === undefined
    ? apply(turn, point) : add(apply(turn, sub(point, hip)), hip));

  const [nod, look, tilt] = pose.head;
  return {
    ...common,
    sleep: false, food: !!pose.food, shadow: true,
    joints: joints.map(place),
    body: turn,
    // Com o giro dado pelo jogo, o olhar segue o corpo.
    head: mul(turn, mul(rotY(yaw === undefined ? look : 0), mul(rotX(nod), rotZ(-tilt)))),
    uHeadPos: place(head),
    uBreath: 0,
    uEyeOpen: pose.eyeOpen ?? b.eye,
    uSmile: pose.smile ?? b.smile,
    uMouthOpen: pose.mouthOpen ?? 0,
    uGaze: pose.gaze ?? [0.05, 0],
  };
}
