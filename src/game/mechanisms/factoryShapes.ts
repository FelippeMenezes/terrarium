import { FACTORY } from '../../sim/furniture/index.ts';
import { smooth } from '../../sim/math.ts';
import { add, apply, type Mat3, mul, rotX, rotZ, scale, sub, unit, type Vec3 } from '../residents/poses/vectors.ts';
import { type Color, hex, lit } from '../webgl/color.ts';
import { MeshBuilder, type MeshPart } from '../webgl/Mesh.ts';
import { lettering } from './fridgeDoor.ts';

// A forma do robô e do drone da fábrica de armas, para os dois modos de desenho.
//
// O robô não tem ossos: cada ponto da malha guarda o seu lugar em três poses (parado, na guarda e esquivando), e o desenho
// mistura duas delas. Isso se chama "morph target", e sai mais barato que um esqueleto para quem só faz um movimento.
//
// A régua do robô: x = lado (+x é o fundo da sala), y = altura, z = para onde ele olha, a direita da sala. A do drone: x =
// direita, y = altura, z = para o vidro.

/** As três poses do robô: quanto a guarda está erguida e quanto ele se esquiva. */
const POSES = [{ guard: 0, duck: 0 }, { guard: 1, duck: 0 }, { guard: 1, duck: 1 }] as const;
/** Um lugar e um giro em cada uma das três poses. */
type Frames = readonly { at: Vec3; turn: Mat3 }[];
const STILL: Mat3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** O mesmo lugar nas três. */
const fixed = (at: Vec3, turn = STILL): Frames => POSES.map(() => ({ at, turn }));

const COLORS = {
  shell: hex('#e4e6e8'), joint: hex('#26272b'), steel: hex('#9ba1a7'), rim: hex('#cfae76'), visor: hex('#0f1013'), light: hex('#9deeff'),
  orange: hex('#f2801c'), dark: hex('#2b2c30'), ink: hex('#20262c'),
};

/** O giro que leva a altura (y) até esta direção. */
function along(way: Vec3): Mat3 {
  const y = unit(way);
  // Um eixo de lado que não coincida com o do próprio membro
  const side: Vec3 = Math.abs(y[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0];
  const dot = side[0] * y[0] + side[1] * y[1] + side[2] * y[2];
  const x = unit(sub(side, scale(y, dot)));
  const z: Vec3 = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  return [[x[0], y[0], z[0]], [x[1], y[1], z[1]], [x[2], y[2], z[2]]];
}

/** Junta do meio de dois ossos, dobrada para o lado de `pole`. */
function joint(from: Vec3, to: Vec3, first: number, second: number, pole: Vec3): Vec3 {
  const line = sub(to, from);
  const far = Math.min(first + second - 0.01, Math.hypot(...line));
  const way = unit(line);
  const part = (first * first - second * second + far * far) / (2 * far);
  const out = Math.sqrt(Math.max(0, first * first - part * part));
  const dot = pole[0] * way[0] + pole[1] * way[1] + pole[2] * way[2];
  return add(add(from, scale(way, part)), scale(unit(sub(pole, scale(way, dot))), out));
}

const PELVIS: Vec3 = [0, 41.5, 0];
/** Onde fica cada junta do robô em uma pose. `side`: 1 = lado do fundo. */
function robotPose({ guard, duck }: (typeof POSES)[number]) {
  const pelvis: Vec3 = [-2 * duck, PELVIS[1] - 13 * duck, 0.5 * duck];
  // Inclina o tronco para o lado do vidro, e um pouco para a frente
  const turn = mul(rotX(0.2 * duck), rotZ(0.5 * duck));
  /** Um ponto do tronco, dado como na pose parada. */
  const upper = (point: Vec3): Vec3 => add(pelvis, apply(turn, sub(point, PELVIS)));
  const limbs = (side: number) => {
    const shoulder: Vec3 = [side * 11.4, 66, 0];
    const elbow = add(shoulder, scale(unit([side * (3.6 - guard * 2), -15 + guard * 1.5, -1 + guard * 8.5]), 15.4));
    const wrist = add(elbow, scale(unit(guard ? [-side * 5.5, 10, 4.5] : [-side * 2.4, -7.5, 8.5]), 11.6));
    const hip = add(pelvis, [side * 6.2, 0, 0]);
    const ankle: Vec3 = [side * 8.8, 5, -0.5];
    return {
      shoulder: upper(shoulder), elbow: upper(elbow), wrist: upper(wrist), hip, ankle,
      knee: joint(hip, ankle, 19.3, 17.8, [side * (0.25 + duck * 0.35), 0, 1]),
    };
  };
  return { turn, upper, pelvis, sides: { 1: limbs(1), [-1]: limbs(-1) } as Record<1 | -1, ReturnType<typeof limbs>> };
}
const ROBOT_POSES = POSES.map(robotPose);
/** O meio da cabeça na pose parada. */
const HEAD: Vec3 = [0, 79.2, 0.5];
const CHEST: Vec3 = [0, 58.5, 0];

/** O peso de cada uma das três poses. `dodge`: de 0 a 2, como em dodgeAt. */
export const poseWeights = (dodge: number): Vec3 => (dodge <= 1 ? [1 - dodge, dodge, 0] : [0, 2 - dodge, dodge - 1]);
/** O meio da cabeça do robô, na sala: x, altura e profundidade. */
export function robotHead(dodge: number): { x: number; y: number; depth: number } {
  const weights = poseWeights(dodge);
  const [x, y, z] = ROBOT_POSES.reduce<Vec3>((sum, { upper }, i) => add(sum, scale(upper(HEAD), weights[i]!)), [0, 0, 0]);
  return { x: FACTORY.robot.x + z, y, depth: FACTORY.robot.depth + x };
}

/** Números de cada ponto: o lugar nas três poses. O do drone é o mesmo em todas. */
const NUMBERS = 9;
/** O eixo das hélices, a partir do meio do drone, e a altura delas. */
export const MOTORS = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]): Vec3 => [x! * 13.4, 13.6, z! * 13.4]);
/** O raio do círculo que uma hélice varre. */
export const BLADE = 11.4;

/** Monta as duas malhas. Os pontos já saem em x, altura e profundidade, a partir do meio do robô ou do drone, no chão. */
export class FactoryShapes extends MeshBuilder {
  readonly robot: MeshPart;
  readonly drone: MeshPart;
  /** Uma hélice, em volta do eixo dela. */
  readonly blade: MeshPart;

  constructor() {
    super(NUMBERS);
    this.robot = this.part(() => this.addRobot());
    this.drone = this.part(() => this.addDrone());
    this.blade = this.part(() => {
      for (const side of [-1, 1]) this.solid(fixed([side * 5.7, 0, 0]), [5.7, 0.5, 2.1], 1, COLORS.dark, [8, 4], false);
    });
  }

  /** Um ponto, com a luz já na cor: vem de cima, do vidro e da direita. `robot`: na régua dele. */
  private put(frames: Frames, point: Vec3, normal: Vec3, color: Color, robot: boolean, glow = false): number {
    const numbers = frames.flatMap(({ at, turn }) => {
      const [x, y, z] = add(at, apply(turn, point));
      return robot ? [z, y, x] : [x, y, -z];
    });
    const [nx, ny, nz] = apply(frames[0]!.turn, normal);
    const [right, glass] = robot ? [nz, -nx] : [nx, nz];
    const light = 0.5 + 0.34 * Math.max(0, ny) + 0.24 * Math.max(0, glass) + 0.2 * Math.max(0, right) - 0.12 * Math.max(0, -ny);
    const shine = Math.max(0, ny * 0.6 + glass * 0.65 + right * 0.45) ** 16 * 55;
    return this.vertex(numbers, glow ? color : lit(color, light).map((v) => Math.min(255, v + shine)));
  }

  /** Uma grade de pontos em volta de um eixo, já ligada em faces. `at`: o ponto e a normal de cada volta (u) e anel (v). */
  private grid(frames: Frames, [turns, rings]: readonly [number, number], color: (point: Vec3) => Color, robot: boolean,
    at: (u: number, v: number) => { point: Vec3; normal: Vec3 }): void {
    const first = this.vertexCount;
    for (let i = 0; i <= turns; i++) for (let j = 0; j <= rings; j++) {
      const { point, normal } = at(i / turns, j / rings);
      this.put(frames, point, normal, color(point), robot);
    }
    for (let i = 0; i < turns; i++) for (let j = 0; j < rings; j++) {
      const a = first + i * (rings + 1) + j;
      this.quad(a, a + rings + 1, a + rings + 2, a + 1);
    }
  }

  /** Elipse (`round` = 1) ou caixa de quinas macias (perto de 0,3). */
  private solid(frames: Frames, size: Vec3, round: number, color: Color | ((point: Vec3) => Color), detail: readonly [number, number], robot = true): void {
    const power = (value: number, by: number) => Math.sign(value) * Math.abs(value) ** by;
    this.grid(frames, detail, typeof color === 'function' ? color : () => color, robot, (u, v) => {
      const [a, b] = [u * Math.PI * 2, (v - 0.5) * Math.PI];
      const way = (by: number): Vec3 => [power(Math.cos(b), by) * power(Math.cos(a), by), power(Math.sin(b), by), power(Math.cos(b), by) * power(Math.sin(a), by)];
      return { point: way(round).map((value, i) => value * size[i]!) as Vec3, normal: unit(way(2 - round).map((value, i) => value / size[i]!) as Vec3) };
    });
  }

  /** Um membro de pontas redondas, com esta grossura em cada uma. `ends`: onde começa e acaba, em cada pose. */
  private limb(ends: readonly (readonly [Vec3, Vec3])[], from: number, to: number, color: Color, robot = true): void {
    const frames = ends.map(([a, b]) => ({ at: a, turn: along(sub(b, a)) }));
    const long = Math.hypot(...sub(ends[0]![1], ends[0]![0]));
    this.grid(frames, [9, 6], () => color, robot, (u, v) => {
      const [a, top] = [u * Math.PI * 2, v > 0.5];
      // Metade dos anéis em cada ponta redonda
      const b = top ? (v - 0.5 - 1 / 12) * 1.2 * Math.PI : (v - 5 / 12) * 1.2 * Math.PI;
      const [radius, angle] = [top ? to : from, Math.max(-Math.PI / 2, Math.min(Math.PI / 2, b))];
      const normal: Vec3 = [Math.cos(angle) * Math.cos(a), Math.sin(angle), Math.cos(angle) * Math.sin(a)];
      return { point: [normal[0] * radius, normal[1] * radius + (top ? long : 0), normal[2] * radius], normal };
    });
  }

  /** O robô: casca branca, juntas pretas e antebraços de metal. */
  private addRobot(): void {
    const { shell, joint: black, steel, rim, visor, light, ink } = COLORS;
    const poses = ROBOT_POSES;
    const onTorso = (point: Vec3): Frames => poses.map(({ upper, turn }) => ({ at: upper(point), turn }));
    const between = (a: Vec3, b: Vec3, part: number): Vec3 => add(a, scale(sub(b, a), part));

    // O pescoço, a barriga e o peito, mais largo nos ombros que na cintura
    this.limb(poses.map(({ upper }) => [upper([0, 67, 0]), upper([0, 76, -0.4])]), 2.5, 2.5, black);
    this.limb(poses.map(({ upper }) => [upper([0, 42, 0]), upper([0, 50, 0])]), 4.7, 5.6, black);
    const waist = this.vertexCount;
    this.solid(onTorso(CHEST), [9.8, 11.2, 5.5], 0.45, shell, [18, 10]);
    this.narrow(waist, onTorso(CHEST));
    // O nome no peito: traços soltos, quase encostados nele
    for (const outline of lettering({ text: 'REDBOT', x: 0, y: 4, letter: [1.5, 2.4], step: 2.3 }, 0.5)) {
      const [a, b, c, d] = outline.map(([x, y]) => this.put(onTorso(CHEST), [x, y, 5.6], [0, 0, 1], ink, true)) as [number, number, number, number];
      this.quad(a, b, c, d);
    }

    // A cabeça, um disco grosso, com um aro dourado e o visor preto na frente
    const head = onTorso(HEAD);
    const profile: [radius: number, z: number, color: Color][] = [
      [0, -3.6, shell], [4.4, -3.6, shell], [6, -2.7, shell], [6.6, -1, shell], [6.6, 1.4, shell], [6.5, 1.5, rim], [6.2, 2.9, rim], [5.4, 3.6, rim],
      [5.3, 3.5, visor], [3.4, 3.8, visor], [0, 3.9, visor],
    ];
    const first = this.vertexCount;
    profile.forEach(([radius, z, color], i) => {
      const [before, after] = [profile[Math.max(0, i - 1)]!, profile[Math.min(profile.length - 1, i + 1)]!];
      const [out, front] = [after[1] - before[1], before[0] - after[0]];
      for (let k = 0; k <= 18; k++) {
        const [x, y] = [Math.cos((k / 18) * Math.PI * 2), Math.sin((k / 18) * Math.PI * 2)];
        this.put(head, [x * radius, y * radius, z], unit([x * out, y * out, front]), color, true);
        if (i && k < 18) {
          const at = first + i * 19 + k;
          this.quad(at - 19, at - 18, at + 1, at);
        }
      }
    });
    // O risco de luz do visor
    const [a, b, c, d] = ([[-2.8, -0.3], [2.8, -0.3], [2.8, 1.2], [-2.8, 1.2]] as const).map(
      ([x, y]) => this.put(head, [x, y, 4.1], [0, 0, 1], light, true, true)) as [number, number, number, number];
    this.quad(a, b, c, d);

    for (const side of [1, -1] as const) {
      const of = poses.map(({ sides }) => sides[side]);
      type Name = Exclude<keyof (typeof of)[number], never>;
      const piece = (from: Name, to: Name, [start, end]: readonly [number, number], ra: number, rb: number, color: Color) =>
        this.limb(of.map((one) => [between(one[from], one[to], start), between(one[from], one[to], end)]), ra, rb, color);
      this.solid(of.map(({ shoulder }) => ({ at: shoulder, turn: STILL })), [3.9, 3.9, 3.9], 1, black, [9, 6]);
      this.solid(of.map(({ elbow }) => ({ at: elbow, turn: STILL })), [2.9, 2.9, 2.9], 1, black, [9, 6]);
      piece('shoulder', 'elbow', [0.22, 0.74], 3.9, 3.1, shell);
      piece('elbow', 'wrist', [0.16, 1], 2.3, 2, steel);
      this.solid(of.map(({ elbow, wrist }) => ({ at: add(wrist, scale(unit(sub(wrist, elbow)), 1.8)), turn: along(sub(wrist, elbow)) })), [2.3, 2.6, 2.1], 0.6, steel, [10, 6]);
      this.limb(poses.map(({ pelvis }, i) => [pelvis, of[i]!.hip]), 4, 4.1, black);
      piece('hip', 'knee', [0, 1], 3.3, 3.2, black);
      piece('knee', 'ankle', [0, 1], 2.8, 2, black);
      piece('hip', 'knee', [0.16, 0.74], 5, 3.9, shell);
      piece('knee', 'ankle', [0.22, 0.74], 4, 2.8, shell);
      this.solid(fixed([side * 8.8, 1.8, 2]), [3.5, 1.8, 7.4], 0.45, steel, [12, 6]);
    }
  }

  /** Estreita a parte de baixo do peito, já pronta: refaz o x de cada ponto, na régua do tronco. */
  private narrow(first: number, frames: Frames): void {
    for (let vertex = first; vertex < this.vertexCount; vertex++) frames.forEach(({ at, turn }, pose) => {
      const start = vertex * NUMBERS + pose * 3;
      const [z, y, x] = this.numbers.slice(start, start + 3) as [number, number, number];
      const away = sub([x, y, z], at);
      const local: Vec3 = [0, 1, 2].map((i) => turn[0]![i]! * away[0] + turn[1]![i]! * away[1] + turn[2]![i]! * away[2]) as Vec3;
      const [px, py, pz] = add(at, apply(turn, [local[0] * (0.72 + 0.28 * smooth(local[1], -11, 9)), local[1], local[2]]));
      this.numbers.splice(start, 3, pz, py, px);
    });
  }

  /** O drone: o corpo laranja, com uma faixa preta e dois olhos acesos, quatro braços, motores e pernas. */
  private addDrone(): void {
    const { orange, dark, shell, light } = COLORS;
    this.solid(fixed([0, 8.5, 0]), [10, 4.8, 11], 1, ([x, y]) => (Math.abs(x) < 1.6 && y > 1 ? dark : orange), [20, 10], false);
    for (const side of [-1, 1]) this.solid(fixed([side * 3.6, 8.8, 10.2]), [1.6, 1.6, 1], 1, light, [8, 5], false);
    for (const [x, , z] of MOTORS) {
      const [sx, sz] = [Math.sign(x), Math.sign(z)];
      const arm: [Vec3, Vec3] = [[sx * 3, 8, sz * 3], [x, 8, z]];
      this.limb(POSES.map(() => arm), 1.8, 1.7, shell, false);
      this.solid(fixed([x, 9, z]), [2.7, 4.2, 2.7], 0.6, shell, [9, 5], false);
      const leg: [Vec3, Vec3] = [[x, 5.5, z], [x, 1.5, z]];
      this.limb(POSES.map(() => leg), 1.5, 1.5, orange, false);
    }
  }
}
