import { describe, expect, it } from 'vitest';
import type { Personality } from '../../../sim/types.ts';
import { CLIPS, type Clip, FRAME_COUNT, frameAt, frameTime, hasEnd, RUN_REACH, RUN_STANCE, STANCE, STEP_REACH } from '../characters.ts';
import { boneIndex, restJoints, toBones } from '../skeleton.ts';
import { ANKLE, apply, ARM, FACES, FIGURE_IDS, FIGURES, footSize, legOf, solve, TOE_JOINT } from './index.ts';

const PERSONALITIES = Object.keys(FACES) as Personality[];
const LEFT_ANKLE = 11;
const RIGHT_ANKLE = 14;

describe('caminhada', () => {
  it('o pé assentado recua na velocidade em que o corpo avança: não patina', () => {
    const from = 0.12;
    const to = 0.34;
    for (const figure of FIGURE_IDS) {
      const z = (t: number) => solve('walk', t, 'social', figure, 0).joints[LEFT_ANKLE]![2];
      expect(z(from) - z(to)).toBeCloseTo((2 * STEP_REACH * (to - from)) / STANCE, 1);
    }
  });

  it('um pé repete o outro, meio ciclo depois', () => {
    const left = solve('walk', 0.2, 'lazy', 'female-slim', 0).joints[LEFT_ANKLE]!;
    const right = solve('walk', 0.7, 'lazy', 'female-slim', 0).joints[RIGHT_ANKLE]!;
    expect(right[1]).toBeCloseTo(left[1], 5);
    expect(right[2]).toBeCloseTo(left[2], 5);
  });

  it('nenhum pé afunda no chão', () => {
    for (let t = 0; t < 1; t += 0.02) {
      expect(solve('walk', t, 'grumpy', 'male-heavy', 0).joints[LEFT_ANKLE]![1]).toBeGreaterThan(ANKLE - 0.15);
    }
  });
});

describe('dedos do pé', () => {
  it('com o calcanhar no ar, os dedos continuam chatos e apoiados no chão', () => {
    for (const [clip, t] of [['walk', 0.5], ['walk', 0.58], ['run', 0.3], ['run', 0.34]] as const) {
      const { joints, feet, toes } = solve(clip, t, 'social', 'male-slim', 0);
      expect(apply(feet[0], [0, 0, 1])[1], 'a sola aponta para baixo').toBeLessThan(-0.3);
      expect(apply(toes[0], [0, 0, 1])[1]).toBeCloseTo(0, 5);
      const joint = joints[LEFT_ANKLE]![1] + apply(feet[0], TOE_JOINT)[1];
      expect(Math.abs(joint - (ANKLE + TOE_JOINT[1]))).toBeLessThan(0.45);
    }
  });

  it('no ar, relaxam: voltam a acompanhar o pé', () => {
    const { feet, toes } = solve('walk', 0.8, 'social', 'male-slim', 0);
    expect(toes[0]).toEqual(feet[0]);
  });
});

describe('corrida', () => {
  const left = (t: number, figure = FIGURE_IDS[0]!) => solve('run', t, 'social', figure, 0).joints[LEFT_ANKLE]!;

  it('o pé assentado não patina', () => {
    const [from, to] = [0.06, 0.16];
    for (const figure of FIGURE_IDS) {
      const travelled = ((RUN_REACH.front + RUN_REACH.back) * (to - from)) / RUN_STANCE;
      expect(left(from, figure)[2] - left(to, figure)[2]).toBeCloseTo(travelled, 1);
    }
  });

  it('entre um passo e outro, os dois pés saem do chão', () => {
    for (const personality of PERSONALITIES) for (const figure of FIGURE_IDS) {
      const { joints } = solve('run', (RUN_STANCE + 0.5) / 2, personality, figure, 0);
      // O de trás está com a ponta para baixo, e por isso o tornozelo dele precisa estar mais alto.
      expect(joints[LEFT_ANKLE]![1]).toBeGreaterThan(ANKLE + 4);
      expect(joints[RIGHT_ANKLE]![1]).toBeGreaterThan(ANKLE + 0.8);
    }
  });

  it('o pé não dá saltos: nem ao sair do chão, nem ao pisar', () => {
    const step = 0.005;
    for (let t = 0; t < 1; t += step) {
      const [a, b] = [left(t), left(t + step)];
      expect(Math.hypot(b[1] - a[1], b[2] - a[2]), `t = ${t}`).toBeLessThan(0.8);
    }
  });
});

describe('parado', () => {
  it('os pés não saem do lugar quando o peso troca de perna', () => {
    for (const personality of PERSONALITIES) for (const figure of FIGURE_IDS) {
      const start = solve('ride', 0, personality, figure).joints;
      for (let t = 0; t < 1; t += 0.05) {
        const { joints } = solve('ride', t, personality, figure);
        for (const ankle of [LEFT_ANKLE, RIGHT_ANKLE])
          joints[ankle]!.forEach((v, i) => expect(v).toBeCloseTo(start[ankle]![i]!, 4));
      }
    }
  });

  it('o ciclo se fecha sem salto', () => {
    for (const personality of PERSONALITIES) {
      const [end, start] = [0.9999, 0].map((t) => solve('ride', t, personality, 'male-heavy').joints);
      end!.forEach((joint, i) => joint.forEach((v, k) => expect(v).toBeCloseTo(start![i]![k]!, 1)));
    }
  });
});

describe('fotos do modo de imagens', () => {
  it('cada quadro é mostrado no instante em que foi fotografado', () => {
    for (const clip of Object.keys(CLIPS) as Clip[]) for (let i = 0; i < CLIPS[clip].length; i++) {
      expect(frameAt(clip, frameTime(clip, i) + 1e-6), clip).toBe(i);
      // Abrir a geladeira e pôr a frigideira na chapa têm começo e fim: não se repetem
      if (!hasEnd(clip)) expect(frameAt(clip, 3 + frameTime(clip, i) + 1e-6), clip).toBe(i);
    }
    expect(FRAME_COUNT).toBe(Object.values(CLIPS).reduce((sum, { length }) => sum + length, 0));
  });
});

describe('à mesa', () => {
  it('senta sem arrastar os pés nem esticar as pernas, e termina na pose de comer', () => {
    for (const figure of FIGURE_IDS) for (const personality of PERSONALITIES) {
      const start = solve('sit', 0, personality, figure, 0).joints;
      for (let t = 0; t <= 1; t += 0.05) {
        const { joints } = solve('sit', t, personality, figure, 0);
        for (const ankle of [LEFT_ANKLE, RIGHT_ANKLE]) {
          for (const axis of [0, 1, 2]) expect(joints[ankle]![axis]).toBeCloseTo(start[ankle]![axis]!, 5);
          const thigh = joints[ankle - 2]!;
          expect(Math.hypot(...thigh.map((v, i) => v - joints[ankle]![i]!))).toBeLessThan(legOf(FIGURES[figure]) + 0.3);
        }
      }
      const [end, eating] = [solve('sit', 1, personality, figure, 0).joints, solve('eat', 0, personality, figure, 0).joints];
      end.forEach((joint, i) => joint.forEach((v, axis) => expect(v).toBeCloseTo(eating[i]![axis]!, 3)));
    }
  });
});

describe('juntas', () => {
  it('o ombro sobe com o braço erguido e avança com o braço à frente', () => {
    // Medido contra o peito, que também tomba enquanto ele dança.
    const raised = (t: number) => {
      const { collars, chest } = solve('dance', t, 'social', 'male-athletic', 0);
      return apply(collars[0], [1, 0, 0])[1] - apply(chest, [1, 0, 0])[1];
    };
    expect(raised(0.32)).toBeGreaterThan(raised(0.82) + 0.08);
    const { collars, chest } = solve('eat', 0.3, 'social', 'male-athletic', 0);
    expect(apply(collars[0], [1, 0, 0])[2]).toBeGreaterThan(apply(chest, [1, 0, 0])[2] + 0.1);
  });

  it('o osso do cotovelo gira metade do que o braço dobra', () => {
    const figure = FIGURES['male-slim'];
    const bones = toBones(solve('run', 0.1, 'social', 'male-slim', 0), restJoints(figure), footSize(figure));
    const turn = (bone: 'upperArmL' | 'elbowL' | 'forearmL') => {
      const at = boneIndex(bone) * 12;
      const [x, y] = restJoints(figure)[4]!.map((v, i) => v - restJoints(figure)[3]![i]!) as [number, number, number];
      return [0, 4, 8].map((row) => (bones[at + row]! * x + bones[at + row + 1]! * y) / ARM);
    };
    const angle = (a: number[], b: number[]) => Math.acos(Math.min(1, a.reduce((sum, v, i) => sum + v * b[i]!, 0)));
    const whole = angle(turn('upperArmL'), turn('forearmL'));
    expect(whole).toBeGreaterThan(1);
    expect(angle(turn('upperArmL'), turn('elbowL'))).toBeCloseTo(whole / 2, 2);
  });
});

describe('poses', () => {
  it('quem começa a se deitar ainda está em pé, com os pés no chão', () => {
    for (const figure of FIGURE_IDS) for (const clip of ['lie', 'lieSide'] as const) {
      const { joints } = solve(clip, 0, 'social', figure);
      for (const ankle of [LEFT_ANKLE, RIGHT_ANKLE]) expect(joints[ankle]![1]).toBeCloseTo(ANKLE, 1);
    }
  });

  it('quem dorme de costas descansa as duas mãos na barriga, na mesma altura', () => {
    for (const figure of FIGURE_IDS) {
      const { joints } = solve('sleep', 0, 'social', figure);
      expect(joints[8]![1]).toBeCloseTo(joints[5]![1], 3);
    }
  });

  it('nenhum braço ou perna estica além do osso, em nenhuma animação', () => {
    for (const clip of Object.keys(CLIPS) as Clip[]) for (const personality of PERSONALITIES) for (const figure of FIGURE_IDS) {
      for (let t = 0; t < 1; t += 0.1) {
        const { joints } = solve(clip, t, personality, figure);
        const reach = (a: number, b: number) => Math.hypot(...joints[a]!.map((v, i) => v - joints[b]![i]!));
        for (const shoulder of [3, 6]) expect(reach(shoulder, shoulder + 2), `${clip} ${t}`).toBeLessThanOrEqual(ARM * 2 + 1e-6);
        for (const thigh of [9, 12])
          expect(reach(thigh, thigh + 2), `${clip} ${t}`).toBeLessThanOrEqual(legOf(FIGURES[figure]) + 1e-6);
      }
    }
  });
});
