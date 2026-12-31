import { describe, expect, it } from 'vitest';
import { LAB_POSTS } from '../../../sim/furniture/index.ts';
import { dodgeAt, punchAt, ROBOT_FACE } from '../../mechanisms/labMachines.ts';
import { robotHead } from '../../mechanisms/labShapes.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { droneLift, FACES, FIGURE_IDS, FIGURES, PUNCH_AT, SCREEN_TURN, solve, WORK_YAW } from './index.ts';

describe('no laboratório', () => {
  it('o soco passa onde estava a cabeça do robô, e nunca encosta nele', () => {
    for (const figure of FIGURE_IDS) {
      let nearest = Infinity;
      for (let t = 0; t <= 1; t += 0.01) {
        const { joints } = solve('spar', t, 'healthy', figure, WORK_YAW.spar);
        const head = robotHead(dodgeAt(t));
        for (const hand of [5, 8]) {
          const [x, y, z] = joints[hand]!.map((v) => v * CHARACTER_SCALE) as [number, number, number];
          const at = { x: LAB_POSTS.spar.x + x, y, depth: LAB_POSTS.spar.depth - z };
          // 6,6 da cabeça do robô e uns 4 da mão
          expect(Math.hypot(at.x - head.x, at.y - head.y, at.depth - head.depth), `${figure} em ${t.toFixed(2)}`).toBeGreaterThan(11);
          if (hand === 8) nearest = Math.min(nearest, Math.hypot(at.x - ROBOT_FACE.x, at.y - ROBOT_FACE.y, at.depth - ROBOT_FACE.depth));
        }
      }
      // Do punho aos nós dos dedos são 3,4, e o rosto dele sai 1,5 do ponto medido
      expect(nearest, figure).toBeLessThan(6.5);
    }
    expect(PUNCH_AT[2]).toBeGreaterThan(10);
    expect(Math.max(...Array.from({ length: 101 }, (_, i) => punchAt(i / 100)))).toBe(1);
  });

  it('soca de braço quase esticado, para a frente, e longe do corpo do robô', () => {
    for (const figure of FIGURE_IDS) {
      const { joints } = solve('spar', 0.53, 'healthy', figure, 0);
      const [shoulder, hand] = [joints[6]!, joints[8]!];
      expect(hand[2] - shoulder[2], figure).toBeGreaterThan(11);
      expect(Math.abs(hand[1] - shoulder[1]), figure).toBeLessThan(12);
    }
  });

  it('diante do telão, a cabeça não gira além do que um pescoço alcança', () => {
    expect(Math.abs(SCREEN_TURN)).toBeLessThan(0.8);
  });

  it('com o controle nas mãos, olha para baixo com o drone no chão e para cima com ele no alto', () => {
    const body = { ...FIGURES['male-slim'], ...FACES.healthy };
    expect(droneLift(0, body)).toBeLessThan(-0.5);
    expect(droneLift(0.5, body)).toBeGreaterThan(0.7);
    for (const figure of FIGURE_IDS) {
      const { remote, joints } = solve('fly', 0.5, 'healthy', figure, 0);
      for (const hand of [5, 8]) expect(Math.hypot(...joints[hand]!.map((v, i) => v - remote!.at[i]!))).toBeLessThan(7);
    }
    expect(solve('fly', 1, 'healthy', 'male-slim', 0).remote).toBeUndefined();
  });
});
