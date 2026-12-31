import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { sendToWork, someone } from '../../sim/world/testHelpers.ts';
import { World } from '../../sim/world/World.ts';
import { type Clip, CLIPS, EXTRA_PARTS, FRAME_COUNT, PART_FRAMES, partHas } from './characters.ts';
import { ResidentMotion } from './ResidentMotion.ts';

describe('folhas de fotos do modo de imagens', () => {
  it('a comum, as pedidas só na hora e a de cada jeito, juntas, têm todas as fotos, sem repetir', () => {
    for (const mood of ['healthy', 'tired', 'exhausted'] as const) {
      const frames = [...PART_FRAMES.common, ...EXTRA_PARTS.flatMap((part) => PART_FRAMES[part]), ...PART_FRAMES[mood]].sort((a, b) => a - b);
      expect(frames).toEqual(Array.from({ length: FRAME_COUNT }, (_, i) => i));
      for (const clip of Object.keys(CLIPS) as Clip[]) {
        expect([partHas('common', clip), ...EXTRA_PARTS.map((part) => partHas(part, clip)), partHas(mood, clip)].filter(Boolean)).toHaveLength(1);
      }
    }
  });

  it('a do insatisfeito tem toda animação que ele mostra ao trabalhar', () => {
    const layout = new Layout(readPlan(['ig|gg', 'ic|cc', 'iw|ww', 'i|i']));
    const world = new World(5, layout);
    for (let i = 0; i < 30; i++) world.add(someone);
    const motions = world.residents.map((resident) => new ResidentMotion(resident, layout));
    const area = { left: -1e6, right: 1e6, top: -1e6, bottom: 1e6 } as Parameters<ResidentMotion['update']>[3];
    const seen = new Set<Clip>();
    for (let i = 0; i < 5000; i++) {
      sendToWork(world, i, 'generate', 'cook', 'water');
      world.step();
      for (const motion of motions) {
        motion.update(1, 100, i * 100, area, (x, floor) => ({ x, y: floor, scale: 1 }));
        if (motion.mood === 'dissatisfied') seen.add(motion.clip);
      }
    }
    expect(seen.size).toBeGreaterThan(6);
    for (const clip of seen) expect(partHas('dissatisfied', clip), clip).toBe(true);
  });
});
