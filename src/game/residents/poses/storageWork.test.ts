import { describe, expect, it } from 'vitest';
import { DESK_PATH, STORAGE, STORAGE_POSTS } from '../../../sim/furniture/index.ts';
import { DRAWER, LID, lidPoint } from '../../mechanisms/storageDoors.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { FIGURE_IDS, gripAt, holdAt, solve, WORK_YAW } from './index.ts';

const HANDS = { drawer: 5, tin: 8, pills: 8 } as const;

describe('no depósito', () => {
  it.each(['drawer', 'tin', 'pills'] as const)('%s: a mão não solta o puxador enquanto o móvel se mexe', (task) => {
    for (const figure of FIGURE_IDS) for (let t = 0.12; t <= 0.92; t += 0.04) {
      if (holdAt(t) < 0.99) continue;
      const hand = solve(task, t, 'healthy', figure, 0).joints[HANDS[task]]!;
      const away = Math.hypot(...gripAt(task, t).map((v, i) => v - hand[i]!));
      // Do punho às pontas dos dedos
      expect(away, `${figure} em ${t.toFixed(2)}`).toBeLessThan(4.2);
      expect(away).toBeGreaterThan(1.5);
    }
  });

  it('a gaveta e a tampa não batem em quem as abre', () => {
    const BODY = 11;
    expect(STORAGE_POSTS.drawer.x - DRAWER.x - DRAWER.halfWidth).toBeGreaterThan(BODY);
    for (let open = 0; open <= 1; open += 0.05) for (let along = 0; along <= LID.width; along += 5) {
      const { x, depth } = lidPoint(open, along, LID.thick);
      expect(Math.hypot(x - STORAGE_POSTS.tin.x, depth - STORAGE_POSTS.tin.depth)).toBeGreaterThan(BODY);
    }
  });

  it('sentado, o quadril fica no assento, os joelhos cabem embaixo da mesa e a mão chega ao papel', () => {
    const { chair, desk, paper } = STORAGE;
    const feet = DESK_PATH.at(-1)!;
    for (const figure of FIGURE_IDS) {
      const { joints } = solve('write', 0.3, 'healthy', figure, WORK_YAW.write);
      const at = (i: number) => {
        const [x, y, z] = joints[i]!.map((v) => v * CHARACTER_SCALE) as [number, number, number];
        return { x: feet.x + x, y, depth: feet.depth - z };
      };
      const hip = at(0);
      expect(Math.hypot(hip.x - chair.x, hip.depth - chair.depth)).toBeLessThan(9);
      for (const knee of [10, 13]) expect(at(knee).y).toBeLessThan(desk.height - 6);
      const hand = at(8);
      expect(Math.hypot(hand.x - paper.x, hand.depth - paper.depth)).toBeLessThan(14);
      expect(hand.y).toBeGreaterThan(paper.height);
    }
  });
});
