import type { Mood } from '../../sim/residents/mood.ts';
import { hasEnd, type Clip } from './characters.ts';
import {
  add,
  ANKLE,
  apply,
  between,
  ARM as ARM_LENGTH,
  dot,
  FIGURES,
  footSize,
  HEAD,
  legOf,
  mul,
  NECK,
  PAN_AT,
  scale,
  shoulderOf,
  solve,
  SPINE,
  SPINE_BENDS,
  sub,
  thighOf,
  TOE_JOINT,
  unit,
  type Figure,
  type FigureId,
  type Mat3,
  type Solved,
  type Vec3,
} from './poses/index.ts';

// Liga as poses às malhas. Cada vértice segue um ou dois "ossos"; cada osso é uma matriz
// 3x4 que leva o ponto da pose de descanso até a pose atual.

/** Os ossos, na ordem em que ficam na memória. Osso novo entra no fim. */
export const BONES = [
  'hip', 'chest', 'upperArmL', 'upperArmR', 'forearmL', 'forearmR', 'thighL', 'thighR',
  'shinL', 'shinR', 'footL', 'footR', 'handL', 'handR', 'neck', 'head', 'food',
  // Na cintura, nas clavículas e nos dedos do pé.
  'spine', 'collarL', 'collarR', 'toesL', 'toesR',
  // Giram metade do que a junta dobra: seguram a grossura do cotovelo e do joelho, que com dois ossos
  // só murchariam como uma mangueira. Também é onde uma cotoveleira ou joelheira se prende.
  'elbowL', 'elbowR', 'kneeL', 'kneeR',
  // A prancheta e o lápis, que na cozinha é a espátula. Como a comida, só aparecem em uma animação.
  'board', 'pencil',
  // A frigideira. Nunca está com um Red: fica na chapa (restingPan).
  'pan',
  // Os óculos de proteção: das mãos ao rosto.
  'goggles',
  // O controle remoto do drone.
  'remote',
  // As pontas do cabelo muito comprido, que descansam no corpo e acompanham o peito, e não a cabeça.
  'tresses',
  // O alfinete de cabeça redonda que serve de martelo, e a agulha de bordar.
  'hammer', 'needle',
  // A arma na mão, qualquer que seja.
  'weapon',
  // As duas metades da corda do arco, que esticam quando ela é puxada, e a flecha.
  'cordHigh', 'cordLow', 'arrow',
] as const;
type Bone = (typeof BONES)[number];
/** Posição de um osso nessa lista. */
export const boneIndex = (bone: Bone) => BONES.indexOf(bone);

/** Números por pose: 12 por osso e 5 do rosto (olho, sorriso, boca, olhar x e y). */
const FACE = BONES.length * 12;
/** Quantos números descrevem uma pose: 12 por osso e 5 do rosto. */
export const POSE_SIZE = FACE + 5;
/** O trecho da pose que fala do rosto. É uma janela para os mesmos números, e não uma cópia. */
export const faceOf = (pose: Float32Array) => pose.subarray(FACE, POSE_SIZE);
/** O trecho dos ossos. */
export const bonesOf = (pose: Float32Array) => pose.subarray(0, FACE);

/** Inclinação do lápis: em pé no papel, tombado para a mão direita. No modelo, ele sobe a partir da ponta. */
const PENCIL = arc([0, 1, 0], unit([-0.55, 0.5, -0.5]));
const IDENTITY: Mat3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** Juntas de cada lado dentro de Solved.joints. */
const ARM = [3, 6] as const;
const LEG = [9, 12] as const;
/** Direção do braço esquerdo em descanso. */
export const ARM_REST: Vec3 = unit([0.75, -0.66, 0]);

/** Pose de descanso: em pé, braços abertos para baixo. Nela as malhas são geradas. */
export function restJoints(b: Figure): Vec3[] {
  const chest: Vec3 = [0, b.hipY + SPINE, 0];
  const joints: Vec3[] = [[0, b.hipY, 0], chest, add(chest, [0, NECK, 0])];
  for (const side of [1, -1]) {
    const [x, y, z] = shoulderOf(b);
    const shoulder = add(chest, [side * x, y, z]);
    const along: Vec3 = [side * ARM_REST[0] * ARM_LENGTH, ARM_REST[1] * ARM_LENGTH, 0];
    joints.push(shoulder, add(shoulder, along), add(shoulder, scale(along, 2)));
  }
  for (const side of [1, -1]) {
    const x = side * thighOf(b)[0];
    const top = b.hipY + thighOf(b)[1];
    const half = (top - ANKLE) / 2;
    const knee = Math.sqrt(Math.max(0, (legOf(b) / 2) ** 2 - half ** 2));
    joints.push([x, top, 0], [x, top - half, knee], [x, ANKLE, 0]);
  }
  return joints;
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

/** Giro em volta de um eixo. */
function spin([x, y, z]: Vec3, angle: number): Mat3 {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const k = 1 - c;
  return [
    [c + x * x * k, x * y * k - z * s, x * z * k + y * s],
    [y * x * k + z * s, c + y * y * k, y * z * k - x * s],
    [z * x * k - y * s, z * y * k + x * s, c + z * z * k],
  ];
}

/** Converte uma pose resolvida nos números que o shader recebe. `size`: o do pé (footSize). */
export function toBones(pose: Solved, rest: Vec3[], size: number): Float32Array<ArrayBuffer> {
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

  set('head', pose.head, [0, 0, 0], pose.headAt);
  // A respiração estufa o tronco para a frente.
  const swell: Vec3 = [1, 1, 1 + pose.breath * 0.05];
  // Gira com o peito, mas é medido a partir da cabeça, como todo cabelo: só assim um ponto pode seguir um pouco de cada um.
  set('tresses', pose.chest, [0, 0, 0], add(joint(1), apply(pose.chest, [0, NECK + HEAD, 0.3])));
  set('hip', pose.hips, rest[0]!, joint(0), swell);
  set('spine', pose.spine, add(rest[0]!, [0, SPINE * SPINE_BENDS[0], 0]), pose.spineAt, swell);
  set('chest', pose.chest, rest[1]!, joint(1), swell);
  // Cada parte do membro continua o giro da anterior, para não torcer. `half`: o osso da junta.
  const follow = (bone: Bone, a: number, b: number, base: Mat3, half?: Bone): Mat3 => {
    const before = apply(base, unit(sub(rest[b]!, rest[a]!)));
    const after = unit(sub(joint(b), joint(a)));
    if (half) set(half, mul(arc(before, unit(add(before, after))), base), rest[a]!, joint(a));
    const turn = mul(arc(before, after), base);
    set(bone, turn, rest[a]!, joint(a));
    return turn;
  };
  set('neck', pose.neck, rest[2]!, joint(2));
  (['L', 'R'] as const).forEach((side, i) => {
    const [arm, leg] = [ARM[i]!, LEG[i]!];
    // A clavícula leva o ombro: o lugar dela sai de onde ele está.
    set(`collar${side}`, pose.collars[i]!, rest[arm]!, joint(arm));
    const upper = follow(`upperArm${side}`, arm, arm + 1, pose.collars[i]!);
    const fore = follow(`forearm${side}`, arm + 1, arm + 2, upper, `elbow${side}`);
    const [palm, forward] = pose.wrists[i]!;
    const flip = i ? -1 : 1;
    const wrist = mul(spin([0, 0, 1], -flip * palm), spin([ARM_REST[1] * -flip, ARM_REST[0], 0], -forward * flip));
    set(`hand${side}`, mul(fore, wrist), rest[arm + 2]!, joint(arm + 2));
    const thigh = follow(`thigh${side}`, leg, leg + 1, pose.hips);
    follow(`shin${side}`, leg + 1, leg + 2, thigh, `knee${side}`);
    const [ankle, foot] = [rest[leg + 2]!, pose.feet[i]!];
    set(`foot${side}`, foot, ankle, joint(leg + 2));
    const toes = scale(TOE_JOINT, size);
    set(`toes${side}`, pose.toes[i]!, add(ankle, toes), add(joint(leg + 2), apply(foot, toes)));
  });
  const hands = scale(add(joint(5), joint(8)), 0.5);
  if (pose.foodAt) set('food', pose.body, [0, 0, 0], apply(pose.body, pose.foodAt));
  else if (pose.food) set('food', pose.body, [0, 0, 0], add(hands, apply(pose.body, [0, 1.6, 2.6])));
  else hide('food', hands);
  if (pose.board) set('board', mul(pose.body, pose.board.turn), [0, 0, 0], apply(pose.body, pose.board.at));
  // Quase sumida, e não de todo: o lápis faz parte da mesma peça, e só é desenhado se ela aparecer
  else if (pose.pencil) set('board', IDENTITY, [0, 0, 0], apply(pose.body, pose.pencil), [0.03, 0.03, 0.03]);
  else hide('board', hands);
  if (pose.board) set('pencil', mul(pose.body, PENCIL), [0, 0, 0], apply(pose.body, pose.board.tip));
  else if (pose.pencil) set('pencil', mul(pose.body, PENCIL), [0, 0, 0], apply(pose.body, pose.pencil));
  else if (pose.tool) set('pencil', mul(pose.body, arc([0, 1, 0], pose.tool.way)), [0, 0, 0], apply(pose.body, pose.tool.at));
  else hide('pencil', hands);
  hide('pan', hands);
  if (pose.goggles) {
    // O modelo é feito na régua da cabeça. Nas mãos, acompanha o corpo; no rosto, a cabeça
    const { at, worn } = pose.goggles;
    const turn = pose.body.map((row, i) => between(row, pose.head[i]!, worn)) as Mat3;
    set('goggles', turn, [0, 0, 0], between(apply(pose.body, at), pose.headAt, worn));
  } else hide('goggles', hands);
  if (pose.remote) set('remote', mul(pose.body, pose.remote.turn), [0, 0, 0], apply(pose.body, pose.remote.at));
  else hide('remote', hands);
  if (pose.weapon) set('weapon', mul(pose.body, pose.weapon.turn), [0, 0, 0], apply(pose.body, pose.weapon.at));
  else hide('weapon', hands);
  for (const [bone, end] of [['cordHigh', 'high'], ['cordLow', 'low']] as const) {
    if (!pose.cord) { hide(bone, hands); continue; }
    // O modelo é um fio em pé, de comprimento 1: aqui ele ganha a direção e o tamanho
    const way = sub(pose.cord.at, pose.cord[end]);
    set(bone, mul(pose.body, arc([0, 1, 0], unit(way))), [0, 0, 0], apply(pose.body, pose.cord[end]), [1, Math.hypot(...way), 1]);
  }
  if (pose.arrow) set('arrow', mul(pose.body, pose.arrow.turn), [0, 0, 0], apply(pose.body, pose.arrow.at));
  else hide('arrow', hands);
  // Os dois sobem a partir da mão
  for (const bone of ['hammer', 'needle'] as const) {
    const held = pose[bone];
    if (held) set(bone, mul(pose.body, arc([0, 1, 0], held.way)), [0, 0, 0], apply(pose.body, held.at));
    else hide(bone, hands);
  }
  out.set([pose.eyeOpen, pose.smile, pose.mouthOpen, ...pose.gaze], FACE);
  return out;
}

/** O sorriso de quem ri de boca aberta, e a abertura da boca. O shader mostra os dentes acima de TEETH_SMILE. */
const GRIN = { smile: 2, mouth: 1.25 };
/** Um sorriso mais largo que o de qualquer jeito (FACES): só quem ri chega a ele. */
export const TEETH_SMILE = 1.5;
/** A risada de quem tem esse traço (`Look.grin`): só à toa e saudável. Nas outras horas, quem manda no rosto é o jeito. */
export function showGrin(pose: Float32Array, grin: boolean | undefined, clip: Clip, mood: Mood): void {
  if (!grin || clip !== 'ride' || mood !== 'healthy') return;
  const face = faceOf(pose);
  face[1] = GRIN.smile;
  face[2] = GRIN.mouth;
}

/** Animações do modelo 3D. De costas e de frente são o mesmo andar (ou correr), com o Red girado. */
export type ModelClip = Exclude<
  Clip,
  'away' | 'toward' | 'runAway' | 'runToward' | 'carryAway' | 'carryToward' | 'eatAway' | 'sitAway'
>;
/** No 3D, andar de lado, de frente e de costas é a mesma animação, com o corpo girado. */
export function modelClip(clip: Clip): ModelClip {
  if (clip === 'away' || clip === 'toward') return 'walk';
  if (clip === 'carryAway' || clip === 'carryToward') return 'carry';
  if (clip === 'eatAway') return 'eat';
  if (clip === 'sitAway') return 'sit';
  return clip === 'runAway' || clip === 'runToward' ? 'run' : clip;
}

/** Quem está parado tem um ciclo de quase 10 segundos, e o coice de um tiro dura um instante, e o pneu é erguido aos trancos: por isso, mais amostras. */
const samplesIn = (clip: ModelClip) => (clip === 'ride' || clip === 'rifle' || clip === 'bow' || clip === 'flip' ? 96 : 32);
/** Nestas, quem vira o Red é o jogo: a pose sai de frente. */
const FORWARD: ModelClip[] = [
  'walk',
  'run',
  'inspect',
  'valve',
  'carry',
  'fetch',
  'cook',
  'pan',
  'serve',
  'take',
  'eat',
  'sit',
  'drink',
  'slide',
  'squat',
  'seated',
  'bathe',
  'chat',
  'kiss',
  'climb',
  'drawer',
  'tin',
  'pills',
  'settle',
  'write',
  'browse',
  'ponder',
  'compute',
  'examine',
  'goggles',
  'shock',
  'recover',
  'assemble',
  'tune',
  'pack',
  'spar',
  'fly',
  'cut',
  'sew',
  'forge',
  'wire',
  'design',
  'fit',
  'rifle',
  'bow',
  'pedal',
  'ropes',
  'flip',
];
const tables = new Map<string, Float32Array[]>();

/**
 * Poses de uma animação, calculadas uma vez e guardadas. Refazer as contas do esqueleto a
 * cada quadro, para cada Red, custaria caro em PC fraco.
 */
function samplesOf(mood: Mood, figure: FigureId, clip: ModelClip, pregnant: boolean): Float32Array[] {
  const key = `${mood}-${figure}-${clip}${pregnant ? '-pregnant' : ''}`;
  let table = tables.get(key);
  if (!table) {
    const rest = restJoints(FIGURES[figure]);
    const once = hasEnd(clip);
    const samples = samplesIn(clip);
    const steps = once ? samples - 1 : samples;
    table = Array.from({ length: samples }, (_, i) =>
      toBones(
        solve(clip, i / steps, mood, figure, FORWARD.includes(clip) ? 0 : undefined, pregnant),
        rest,
        footSize(FIGURES[figure]),
      ),
    );
    tables.set(key, table);
  }
  return table;
}

/** Um osso encolhido a zero esconde a peça presa nele. */
export function isShown(pose: Float32Array, bone: Bone): boolean {
  const at = boneIndex(bone) * 12;
  return Math.abs(pose[at]!) + Math.abs(pose[at + 4]!) + Math.abs(pose[at + 8]!) > 0.02;
}

const mix = (out: Float32Array, a: Float32Array, b: Float32Array, amount: number) => {
  for (let i = 0; i < POSE_SIZE; i++) out[i] = a[i]! + (b[i]! - a[i]!) * amount;
};

/** Escreve em `out` a pose exata do ponto `cycle` (0 a 1), entre duas guardadas. */
export function samplePose(
  out: Float32Array, mood: Mood, figure: FigureId, clip: ModelClip, cycle: number, pregnant = false,
): void {
  const table = samplesOf(mood, figure, clip, pregnant);
  const { length } = table;
  const once = hasEnd(clip);
  const position = once ? Math.min(1, cycle) * (length - 1) : (cycle % 1) * length;
  const index = Math.min(length - 1, Math.floor(position));
  const next = once ? Math.min(length - 1, index + 1) : (index + 1) % length;
  mix(out, table[index]!, table[next]!, position - index);
}

/** Tomba a pose inteira em volta de um ponto à altura `pivot`. Positivo: sentido do relógio, para quem olha. */
export function tiltPose(pose: Float32Array, angle: number, pivot: number): void {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  for (let at = 0; at < FACE; at += 12) {
    for (let i = 0; i < 4; i++) {
      const [x, y] = [pose[at + i]!, pose[at + 4 + i]! - (i === 3 ? pivot : 0)];
      pose[at + i] = x * cos + y * sin;
      pose[at + 4 + i] = y * cos - x * sin + (i === 3 ? pivot : 0);
    }
  }
}

/** Aproxima `out` de `target`: funde uma animação na outra. */
export const blendPose = (out: Float32Array, target: Float32Array, amount: number) =>
  mix(out, out, target, amount);

/** Só a frigideira, na chapa, vista por quem cozinha. `yaw`: giro já gravado, para as fotos. */
export function restingPan(yaw = 0): Float32Array<ArrayBuffer> {
  const out = new Float32Array(POSE_SIZE);
  const spun = spin([0, 1, 0], yaw);
  const [place, rows] = [apply(spun, PAN_AT), spun];
  rows.forEach((row, i) => out.set([...row, place[i]!], boneIndex('pan') * 12 + i * 4));
  return out;
}
