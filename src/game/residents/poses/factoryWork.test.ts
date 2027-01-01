import { describe, expect, it } from 'vitest';
import { CHARACTER_SCALE } from '../characters.ts';
import { FACES, FIGURE_IDS, FIGURES, WORK_YAW } from './index.ts';
import { FACTORY_POSTS } from '../../../sim/furniture/index.ts';
import { dodgeAt, ROBOT_FACE } from '../../mechanisms/factoryMachines.ts';
import { robotHead } from '../../mechanisms/factoryShapes.ts';
import { droneLift, WORK_AT } from './factoryWork.ts';
import { ARM, SPINE } from './body.ts';
import { solve } from './solve.ts';

const HANDS = [5, 8] as const;
const CLIPS = Object.keys(WORK_AT) as (keyof typeof WORK_AT)[];
const CYCLES = [...CLIPS, 'spar', 'fly'] as const;

describe('trabalhar na fábrica', () => {
  it.each(CLIPS)('%s: as mãos chegam ao objeto, em todos os corpos', (clip) => {
    for (const figure of FIGURE_IDS) for (let t = 0; t < 1; t += 0.1) {
      const { joints } = solve(clip, t, 'healthy', figure, 0);
      const near = Math.min(...HANDS.map((hand) => Math.hypot(...joints[hand]!.map((v, i) => v - WORK_AT[clip][i]!))));
      expect(near, `${figure} ${t}`).toBeLessThan(9);
      expect(joints[HANDS[0]]![1]).toBeLessThan(FIGURES[figure].hipY + SPINE + ARM);
    }
  });

  it.each(CYCLES)('%s: o ciclo se fecha sem salto, porque o gesto se repete', (clip) => {
    const [end, start] = [0.9999, 0].map((t) => solve(clip, t, 'healthy', 'male-slim', 0).joints);
    end!.forEach((joint, i) => joint.forEach((v, k) => expect(v).toBeCloseTo(start![i]![k]!, 1)));
  });

  it('o objeto fica ao alcance do braço, à frente do corpo', () => {
    for (const [clip, [x, , z]] of Object.entries(WORK_AT)) {
      expect(z, clip).toBeGreaterThan(10);
      expect(Math.hypot(x, z) * CHARACTER_SCALE, clip).toBeLessThan(36);
    }
  });

  it('o soco passa onde estava a cabeça do robô, e nunca encosta nele', () => {
    for (const figure of FIGURE_IDS) {
      let nearest = Infinity;
      for (let t = 0; t <= 1; t += 0.01) {
        const { joints } = solve('spar', t, 'healthy', figure, WORK_YAW.spar);
        const head = robotHead(dodgeAt(t));
        for (const hand of HANDS) {
          const [x, y, z] = joints[hand]!.map((v) => v * CHARACTER_SCALE) as [number, number, number];
          const at = { x: FACTORY_POSTS.spar.x + x, y, depth: FACTORY_POSTS.spar.depth - z };
          // 6,6 da cabeça do robô e uns 4 da mão
          expect(Math.hypot(at.x - head.x, at.y - head.y, at.depth - head.depth), `${figure} em ${t.toFixed(2)}`).toBeGreaterThan(11);
          if (hand === 8) nearest = Math.min(nearest, Math.hypot(at.x - ROBOT_FACE.x, at.y - ROBOT_FACE.y, at.depth - ROBOT_FACE.depth));
        }
      }
      // Do punho aos nós dos dedos são 3,4, e o rosto dele sai 1,5 do ponto medido
      expect(nearest, figure).toBeLessThan(6.5);
    }
  });

  it('com o controle nas mãos, olha para baixo com o drone no chão e para cima com ele no alto', () => {
    const body = { ...FIGURES['male-slim'], ...FACES.healthy };
    expect(droneLift(0, body)).toBeLessThan(-0.5);
    expect(droneLift(0.48, body)).toBeGreaterThan(0.6);
    for (const figure of FIGURE_IDS) {
      const { remote, joints } = solve('fly', 0.5, 'healthy', figure, 0);
      for (const hand of HANDS) expect(Math.hypot(...joints[hand]!.map((v, i) => v - remote!.at[i]!))).toBeLessThan(7);
    }
    expect(solve('fly', 1, 'healthy', 'male-slim', 0).remote).toBeUndefined();
  });
});
