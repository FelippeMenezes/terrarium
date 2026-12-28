import type { Personality } from '../sim/types.ts';
import { CLIPS, type Clip } from './characters.ts';
import {
  add, apply, BODIES, dot, mul, scale, solve, sub, type Mat3, type Solved, type Vec3,
} from './poses.ts';

// Liga as poses às malhas. Cada vértice segue um ou dois "ossos"; cada osso é uma matriz
// 3x4 que leva o ponto da pose de descanso até a pose atual.

export const BONES = [
  'hip', 'chest', 'upperArmL', 'upperArmR', 'forearmL', 'forearmR', 'thighL', 'thighR',
  'shinL', 'shinR', 'footL', 'footR', 'head', 'food', 'blanket', 'pillow',
] as const;
export type Bone = (typeof BONES)[number];
export const boneIndex = (bone: Bone) => BONES.indexOf(bone);

/** Números por pose: 12 por osso e 5 do rosto (olho, sorriso, boca, olhar x e y). */
const FACE = BONES.length * 12;
export const POSE_SIZE = FACE + 5;
export const faceOf = (pose: Float32Array) => pose.subarray(FACE, POSE_SIZE);
export const bonesOf = (pose: Float32Array) => pose.subarray(0, FACE);

const IDENTITY: Mat3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** Juntas de cada lado dentro de Solved.joints. */
const ARM = [3, 6] as const;
const LEG = [9, 12] as const;
const TOE = [15, 16] as const;

const unit = (v: Vec3): Vec3 => scale(v, 1 / (Math.hypot(...v) || 1));

/** Pose de descanso: em pé, braços abertos para baixo. Nela as malhas são geradas. */
export function restJoints(personality: Personality): Vec3[] {
  const b = BODIES[personality];
  const hip: Vec3 = [0, b.hipY, 0];
  const chest: Vec3 = [0, b.hipY + b.torso - 3, 0];
  const joints: Vec3[] = [hip, chest, add(chest, [0, 6.5, 0.6])];
  const toes: Vec3[] = [];
  for (const side of [1, -1]) {
    const shoulder = add(chest, [side * (b.chest + 0.8), 2, 0]);
    const along: Vec3 = [side * 0.75 * 7.6, -0.66 * 7.6, 0];
    joints.push(shoulder, add(shoulder, along), add(shoulder, scale(along, 2)));
  }
  for (const side of [1, -1]) {
    const x = side * b.hip * 0.52;
    const [top, bottom] = [b.hipY - 1, 3.6];
    const half = (top - bottom) / 2;
    const knee = Math.sqrt(Math.max(0, ((b.hipY - 1.5) / 2) ** 2 - half ** 2));
    joints.push([x, top, 0], [x, top - half, knee], [x, bottom, 0]);
    toes.push([x + side * 0.9, bottom - 1.2, 4.6]);
  }
  return [...joints, ...toes];
}

/** Menor giro que leva a direção `a` até a direção `b`. */
function arc(a: Vec3, b: Vec3): Mat3 {
  const c = dot(a, b);
  if (c < -0.9999) return [[-1, 0, 0], [0, -1, 0], [0, 0, 1]];
  const [x, y, z] = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const k = 1 / (1 + c);
  return [
    [c + x * x * k, x * y * k - z, x * z * k + y],
    [y * x * k + z, c + y * y * k, y * z * k - x],
    [z * x * k - y, z * y * k + x, c + z * z * k],
  ];
}

/** Converte uma pose resolvida nos números que o shader recebe. */
export function toBones(pose: Solved, rest: Vec3[]): Float32Array {
  const out = new Float32Array(POSE_SIZE);
  const set = (bone: Bone, turn: Mat3, from: Vec3, to: Vec3, size: Vec3 = [1, 1, 1]) => {
    const at = boneIndex(bone) * 12;
    const move = sub(to, apply(turn, [from[0] * size[0], from[1] * size[1], from[2] * size[2]]));
    turn.forEach((row, i) => {
      out.set([row[0] * size[0], row[1] * size[1], row[2] * size[2], move[i]!], at + i * 4);
    });
  };
  const hide = (bone: Bone, at: Vec3) => set(bone, IDENTITY, [0, 0, 0], at, [0, 0, 0]);
  const joint = (i: number) => pose.joints[i]!;

  set('head', pose.head, [0, 0, 0], pose.uHeadPos);
  if (pose.sleep) {
    // Sob o cobertor não há corpo: ele encolhe até sumir, e o cobertor cresce no lugar.
    for (const bone of BONES.slice(0, 12)) hide(bone, [8, 6, 0]);
    hide('food', [8, 6, 0]);
    set('blanket', IDENTITY, [0, 0, 0], [0, 0, 0], [1, 1 + pose.uBreath * 0.07, 1]);
    set('pillow', IDENTITY, [0, 0, 0], [0, 0, 0]);
  } else {
    hide('blanket', [8, 3, 0]);
    hide('pillow', [-18, 0, 0]);
    set('hip', pose.body, rest[0]!, joint(0));
    set('chest', pose.body, rest[1]!, joint(1));
    // Cada parte do membro continua o giro da anterior, para não torcer.
    const follow = (bone: Bone, a: number, b: number, base: Mat3): Mat3 => {
      const before = apply(base, unit(sub(rest[b]!, rest[a]!)));
      const turn = mul(arc(before, unit(sub(joint(b), joint(a)))), base);
      set(bone, turn, rest[a]!, joint(a));
      return turn;
    };
    (['L', 'R'] as const).forEach((side, i) => {
      const [arm, leg, toe] = [ARM[i]!, LEG[i]!, TOE[i]!];
      const upper = follow(`upperArm${side}`, arm, arm + 1, pose.body);
      follow(`forearm${side}`, arm + 1, arm + 2, upper);
      const thigh = follow(`thigh${side}`, leg, leg + 1, pose.body);
      follow(`shin${side}`, leg + 1, leg + 2, thigh);
      follow(`foot${side}`, leg + 2, toe, pose.body);
    });
    const hands = scale(add(joint(5), joint(8)), 0.5);
    if (pose.food) set('food', pose.body, [0, 0, 0], hands);
    else hide('food', hands);
  }
  out.set([pose.uEyeOpen, pose.uSmile, pose.uMouthOpen, ...pose.uGaze], FACE);
  return out;
}

/** Animações do modelo 3D. De costas e de frente são o mesmo andar, com o boneco girado. */
export type ModelClip = Exclude<Clip, 'away' | 'toward'>;

const SAMPLES = 32;
const tables = new Map<string, Float32Array[]>();

/**
 * Poses de uma animação, calculadas uma vez e guardadas. Refazer as contas do esqueleto a
 * cada quadro, para cada boneco, custaria caro em PC fraco.
 */
function samplesOf(personality: Personality, clip: ModelClip): Float32Array[] {
  const key = `${personality}-${clip}`;
  let table = tables.get(key);
  if (!table) {
    const rest = restJoints(personality);
    // Deitar tem começo e fim; as outras animações se repetem.
    const end = clip === 'lie' ? (CLIPS.lie.length - 1) / CLIPS.lie.length : 1;
    const steps = clip === 'lie' ? SAMPLES - 1 : SAMPLES;
    table = Array.from({ length: SAMPLES }, (_, i) => (
      toBones(solve(clip, (i / steps) * end, personality, 'short', clip === 'walk' ? 0 : undefined), rest)
    ));
    tables.set(key, table);
  }
  return table;
}

const mix = (out: Float32Array, a: Float32Array, b: Float32Array, amount: number) => {
  for (let i = 0; i < POSE_SIZE; i++) out[i] = a[i]! + (b[i]! - a[i]!) * amount;
};

/** Escreve em `out` a pose exata do ponto `cycle` (0 a 1), entre duas guardadas. */
export function samplePose(
  out: Float32Array, personality: Personality, clip: ModelClip, cycle: number,
): void {
  const table = samplesOf(personality, clip);
  const position = clip === 'lie' ? cycle * (SAMPLES - 1) : (cycle % 1) * SAMPLES;
  const index = Math.min(SAMPLES - 1, Math.floor(position));
  const next = clip === 'lie' ? Math.min(SAMPLES - 1, index + 1) : (index + 1) % SAMPLES;
  mix(out, table[index]!, table[next]!, position - index);
}

/** Aproxima `out` de `target`: funde uma animação na outra. */
export const blendPose = (out: Float32Array, target: Float32Array, amount: number) =>
  mix(out, out, target, amount);
