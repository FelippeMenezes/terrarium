import { smooth } from '../../../sim/math.ts';
import type { Mood } from '../../../sim/residents/mood.ts';
import type { Clip } from '../characters.ts';
import {
  ARM, collarOf, FACES, type FigureId, FIGURES, HEAD, legOf, NECK, shoulderOf, SPINE, SPINE_BENDS, thighOf,
} from './body.ts';
import { cut, design, fit, forge, sew, wire } from './atelierWork.ts';
import { lift, pull } from './gymWork.ts';
import { pedal } from './cardioWork.ts';
import { flip, ropes } from './circuitWork.ts';
import { browse, ponder } from './clinicWork.ts';
import { carry, cook, fetch, pan, serve, take } from './cooking.ts';
import { eat, sit } from './eating.ts';
import { wave } from './curves.ts';
import { assemble, pack, spar, tune, fly } from './factoryWork.ts';
import { examine, goggles, recover, shock } from './growthWork.ts';
import { compute } from './labWork.ts';
import { type Act, type Body, ELBOW, type Solved } from './pose.ts';
import { chat, climb, kiss } from './romance.ts';
import { withBelly } from './pregnancy.ts';
import { bow, rifle } from './rangeWork.ts';
import { run } from './running.ts';
import { dangle, ride } from './standing.ts';
import { drawer, pills, settle, tin, write } from './storageWork.ts';
import { bathe, seated, slide, squat } from './toilet.ts';
import {
  add, apply, bend, between, type Mat3, mul, rotX, rotY, rotZ, scale, sub, turned, undo, unit, type Vec3,
} from './vectors.ts';
import { walk } from './walking.ts';
import { drink, inspect, valve } from './waterWork.ts';
import { WORK_YAW } from './workYaw.ts';

// Da pose ao corpo: junta todas as animações e calcula onde fica cada junta.

const ACTS: Record<Clip, Act> = {
  slide, squat, seated, bathe,
  dangle, inspect, valve, drink, fetch, cook, pan, serve, take, carry, carryAway: carry, carryToward: carry,
  eatAway: eat, sit, sitAway: sit,
  chat, kiss, climb,
  drawer, tin, pills, settle, write, browse, ponder, compute, examine, goggles, shock, recover,
  assemble, tune, pack, spar, fly,
  cut, sew, forge, wire, design, fit, lift, pull, rifle, bow, pedal, ropes, flip,
  walk, away: walk, toward: walk, run, runAway: run, runToward: run, ride, eat,
};
/** Para onde o corpo aponta quando o jogo não diz. */
const YAW: Record<Clip, number> = {
  walk: 1.25,
  away: Math.PI - 0.22,
  toward: 0.2,
  run: 1.25,
  runAway: Math.PI - 0.22,
  runToward: 0.2,
  ride: 0.3,
  carry: 1.25,
  carryAway: Math.PI - 0.22,
  carryToward: 0.2,
  dangle: 0.35,
  ...WORK_YAW,
};

/** Animações de quem trabalha: as mãos estão ocupadas, e o jeito aparece só no rosto e na cabeça. */
const WORKING: ReadonlySet<Clip> = new Set<Clip>([
  'inspect', 'valve', 'fetch', 'cook', 'pan', 'serve', 'carry', 'carryAway', 'carryToward',
  'drawer', 'tin', 'pills', 'write', 'browse', 'ponder', 'compute', 'examine',
  'assemble', 'tune', 'pack', 'spar', 'fly',
  'cut', 'sew', 'forge', 'wire', 'design', 'fit', 'lift', 'pull', 'rifle', 'bow', 'pedal', 'ropes', 'flip',
]);
/** O que o jeito soma à cabeça de quem trabalha. Começa e termina em zero, para emendar com a animação seguinte. */
function attitude(mood: Mood, t: number): Vec3 {
  // Contrariado: balança a cabeça, dizendo que não
  if (mood === 'dissatisfied') return [0.05, wave(t * 2) * 0.2, 0];
  if (mood === 'exhausted') return [0.2, 0, wave(t) * 0.06];
  return [mood === 'tired' ? 0.07 : 0, 0, 0];
}

/** Os dois lados do corpo: +1 é o esquerdo do Red. */
const SIDES = [1, -1] as const;

/** A pose, antes de virar juntas. A grávida exausta não apoia as mãos nos joelhos: a barriga não deixa. */
function poseOf(clip: Clip, t: number, mood: Mood, b: Body, pregnant: boolean) {
  if (!pregnant) return ACTS[clip](t, b, mood);
  return withBelly(ACTS[clip](t, b, clip === 'ride' && mood === 'exhausted' ? 'tired' : mood), clip, t, b);
}

/** Converte a pose em juntas, giros e expressão. `yaw`: no jogo 3D, quem gira o Red é o caminho. */
export function solve(clip: Clip, t: number, mood: Mood, figure: FigureId, yaw = YAW[clip], pregnant = false): Solved {
  const b: Body = { ...FIGURES[figure], ...FACES[mood] };
  const pose = poseOf(clip, t, mood, b, pregnant);
  const hips = turned(pose.pelvis ?? [0, 0, 0]);
  const chest = turned(pose.chest ?? [0, 0, 0]);
  const lean = pose.head ?? [0, 0, 0];
  const head = turned(WORKING.has(clip) ? add(lean, attitude(mood, t)) : lean);
  // A coluna se curva em três partes: a bacia, a cintura, que fica no meio do caminho, e as costas.
  const spine = turned(between(pose.pelvis ?? [0, 0, 0], pose.chest ?? [0, 0, 0], 0.5));
  const [low, high] = SPINE_BENDS;
  const spineAt = add(pose.hip, apply(hips, [0, SPINE * low, 0]));
  const chestAt = add(add(spineAt, apply(spine, [0, SPINE * (high - low), 0])), apply(chest, [0, SPINE * (1 - high), 0]));
  const neckAt = add(chestAt, apply(chest, [0, NECK, 0]));
  const neckTurn = turned(between(pose.chest ?? [0, 0, 0], pose.head ?? [0, 0, 0], 0.5));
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
      const drop: Vec3 = [side * outward, up, front];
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
  /** `extra`: o quanto os dedos dobram além do pé. */
  const footTurn = (i: 0 | 1, extra = 0) => {
    const { pitch, out = 0 } = pose.feet[i];
    return mul(turn, mul(rotY(SIDES[i] * out), rotX(-pitch - extra)));
  };
  return {
    food: !!pose.food,
    board: pose.board,
    tool: pose.tool,
    pencil: pose.pencil,
    goggles: pose.goggles,
    remote: pose.remote,
    hammer: pose.hammer,
    needle: pose.needle,
    weapon: pose.weapon,
    cord: pose.cord,
    arrow: pose.arrow,
    foodAt: pose.foodAt,
    joints: joints.map((point) => apply(turn, point)),
    body: turn,
    hips: mul(turn, hips),
    spine: mul(turn, spine),
    chest: mul(turn, chest),
    neck: mul(turn, neckTurn),
    head: mul(turn, head),
    headAt: apply(turn, headAt),
    spineAt: apply(turn, spineAt),
    collars: [mul(turn, collars[0]!), mul(turn, collars[1]!)],
    feet: [footTurn(0), footTurn(1)],
    toes: [footTurn(0, pose.feet[0].toes), footTurn(1, pose.feet[1].toes)],
    wrists: [pose.arms[0].wrist ?? [0, 0], pose.arms[1].wrist ?? [0, 0]],
    breath: pose.breath ?? 0,
    eyeOpen: pose.eyeOpen ?? b.eye,
    smile: pose.smile ?? b.smile,
    mouthOpen: pose.mouthOpen ?? 0,
    gaze: pose.gaze ?? [0.05, 0],
  };
}
