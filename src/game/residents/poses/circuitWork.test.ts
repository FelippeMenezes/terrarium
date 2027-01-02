import { describe, expect, it } from 'vitest';
import { CIRCUIT_POSTS } from '../../../sim/furniture/index.ts';
import { FLIP, ropeAt, strideAt, throwWay } from '../../mechanisms/circuitMachines.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { ANKLE, ARM } from './body.ts';
import { footAt, ropeGrip, tireGrip } from './circuitWork.ts';
import { boneIndex, POSE_SIZE, samplePose } from '../skeleton.ts';
import { FIGURE_IDS } from './index.ts';
import { solve } from './solve.ts';
import { seen } from './storageWork.ts';
import { WORK_YAW } from './workYaw.ts';

const HANDS = [5, 8] as const;
const FEET = [11, 14] as const;
const TIMES = Array.from({ length: 201 }, (_, i) => i / 200);
const away = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((v, i) => v - b[i]!));

describe('treinar na sala de circuito', () => {
  it.each(['ropes', 'flip'] as const)('%s: a série se fecha sem salto', (clip) => {
    const [end, start] = [0.9999, 0].map((t) => solve(clip, t, 'healthy', 'male-slim', 0).joints);
    end!.forEach((joint, i) => joint.forEach((v, k) => expect(v).toBeCloseTo(start![i]![k]!, 1)));
  });

  it('as mãos não largam a corda, em nenhum corpo', () => {
    for (const figure of FIGURE_IDS) for (const t of TIMES) {
      const { joints } = solve('ropes', t, 'healthy', figure, 0);
      HANDS.forEach((hand, i) => expect(away(joints[hand]!, ropeGrip(t, i ? -1 : 1)), `${figure} ${t}`).toBeLessThan(0.6));
    }
  });

  it('e a corda começa onde elas estão', () => {
    for (const t of [0, 0.2, 0.55, 0.8]) for (const side of [1, -1]) {
      expect(away(seen(CIRCUIT_POSTS.ropes, WORK_YAW.ropes, ropeAt(0, side, t, 1)), ropeGrip(t, side))).toBeLessThan(0.1);
    }
  });

  it('as mãos não largam o pneu até ele tombar, em nenhum corpo', () => {
    for (const figure of FIGURE_IDS) for (const t of TIMES) {
      if (t < FLIP.grab || t > FLIP.release) continue;
      const { joints } = solve('flip', t, 'healthy', figure, 0);
      const [, y, z] = tireGrip(t);
      for (const hand of HANDS) expect(Math.hypot(joints[hand]![1] - y, joints[hand]![2] - z), `${figure} ${t}`).toBeLessThan(1.2);
    }
  });

  it('empurrando o pneu, os pés não patinam', () => {
    for (const figure of FIGURE_IDS) for (const t of TIMES) {
      const { joints } = solve('flip', t, 'healthy', figure, 0);
      FEET.forEach((foot, i) => {
        const { ahead, lift } = footAt(i as 0 | 1, t);
        const [, y, z] = joints[foot]!;
        expect(Math.hypot(z + strideAt(t) / CHARACTER_SCALE - ahead, y - ANKLE - lift), `${figure} ${t} pé ${i}`).toBeLessThan(0.8);
      });
    }
  });

  it('nada estica nem entra no chão', () => {
    for (const clip of ['ropes', 'flip'] as const) for (const figure of FIGURE_IDS) for (const t of TIMES) {
      const { joints } = solve(clip, t, 'healthy', figure, 0);
      for (const hand of HANDS) expect(away(joints[hand]!, joints[hand - 1]!), `${clip} ${figure} ${t}`).toBeLessThan(ARM + 0.1);
      expect(Math.min(...joints.map(([, y]) => y))).toBeGreaterThan(1);
    }
  });

  it('no 3D, quem vira o corpo é o jogo: a pose guardada sai de frente', () => {
    const pose = new Float32Array(POSE_SIZE);
    for (const clip of ['ropes', 'flip'] as const) {
      samplePose(pose, 'healthy', 'male-slim', clip, 0);
      const at = boneIndex('hip') * 12;
      // Girado de lado, x e z trocariam de lugar
      expect(Math.abs(pose[at]!), clip).toBeGreaterThan(0.9);
    }
  });

  it('quem está à esquerda do pneu joga para a direita, e vice-versa', () => {
    expect([-50, 200].map((x) => throwWay({ spot: 'flip', moduleAt: 0, targetX: x }))).toEqual([1, -1]);
  });
});
