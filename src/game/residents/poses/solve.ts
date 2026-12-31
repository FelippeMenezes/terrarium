import { smooth } from '../../../sim/math.ts';
import { CHANGE } from '../../../sim/residents/changing.ts';
import type { Personality } from '../../../sim/types.ts';
import { jumpSpin } from '../../mechanisms/closetVisit.ts';
import type { Clip } from '../characters.ts';
import { asleep, climb, lie, lieSide } from './bed.ts';
import {
  ARM, collarOf, FACES, type FigureId, FIGURES, HEAD, legOf, NECK, shoulderOf, SPINE, SPINE_BENDS, thighOf,
} from './body.ts';
import { change } from './changing.ts';
import { carry, cook, fetch, pan, serve } from './cooking.ts';
import { eat, sit } from './eating.ts';
import { type Act, type Body, ELBOW, type Solved } from './pose.ts';
import { run } from './running.ts';
import { dance, dangle, ride } from './standing.ts';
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
  dangle, inspect, valve, drink, change, fetch, cook, pan, serve, carry, carryAway: carry, carryToward: carry,
  eatAway: eat, sit, sitAway: sit,
  walk, away: walk, toward: walk, run, runAway: run, runToward: run, ride, eat, dance, lie, lieSide, climb,
  sleep: (t, b, name) => asleep(lie(1, b), t, name),
  sleepSide: (t, b, name) => asleep(lieSide(1, b), t, name),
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
  dance: 0.2,
  climb: Math.PI - 0.16,
  dangle: 0.35,
  change: Math.PI,
  ...WORK_YAW,
  lie: 0,
  lieSide: 0,
  sleep: 0,
  sleepSide: 0,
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
    food: !!pose.food,
    board: pose.board,
    tool: pose.tool,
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
