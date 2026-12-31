import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { TOILET } from '../../sim/furniture/index.ts';
import { toiletDepth, VISIT } from '../../sim/residents/toiletVisit.ts';
import { CHARACTER_SCALE } from '../residents/characters.ts';
import { FIGURE_IDS, solve } from '../residents/poses/index.ts';
import { doorSlide, HANDLE_FREE, handlePoint, slideAt, TOILET_KNOB } from './toiletDoor.ts';
import { dropAngle, dropHeight, hiddenStrip, SHOWER, slideToilets, toiletsOf } from './toilets.ts';

const layout = new Layout(readPlan(['iwww|i']));
const visitorAt = (elapsed: number) => {
  const [toilet] = toiletsOf(layout);
  return { spot: 'toilet' as const, state: 'doing' as const, elapsed, targetX: toilet!.x, targetFloor: 0 };
};

describe('banheiro', () => {
  it('a porta está toda aberta enquanto alguém passa por ela, e fechada enquanto ele se senta e toma banho', () => {
    for (let t = 0; t < VISIT.seconds; t += 0.05) {
      const depth = toiletDepth(t);
      if (depth > TOILET.front + 1 && depth < TOILET.depth - 1) expect(doorSlide(t), `${t}`).toBeGreaterThan(0.99);
      if (t >= VISIT.sit.from && t <= VISIT.bathe.to) expect(doorSlide(t), `${t}`).toBe(0);
    }
  });

  it('depois que ele sai, a porta fecha sozinha e para', () => {
    const toilets = toiletsOf(layout);
    expect(toilets).toHaveLength(3);
    for (let i = 0; i < 60; i++) slideToilets(toilets, [visitorAt(VISIT.reopen.to)], 16);
    // Só a porta de quem recebeu visita
    expect(toilets.map(({ open }) => open)).toEqual([1, 0, 0]);
    let frames = 0;
    while (slideToilets(toilets, [], 16)) frames++;
    expect(toilets[0]!.open).toBe(0);
    expect(frames).toBeLessThan(70);
  });

  it('a mão acompanha o puxador até soltá-lo', () => {
    for (const figure of FIGURE_IDS) for (let t = 0.3; t < HANDLE_FREE; t += 0.04) {
      const { joints } = solve('slide', t, 'healthy', figure, 0);
      const { x, depth } = handlePoint(slideAt(t));
      const [hx, hy, hz] = joints[8]!;
      const miss = Math.hypot(
        -hx * CHARACTER_SCALE - x,
        hy * CHARACTER_SCALE - TOILET_KNOB.height,
        TOILET.front + hz * CHARACTER_SCALE - depth,
      );
      // Do punho às pontas dos dedos há uns 7
      expect(miss, `${figure} ${t.toFixed(2)}`).toBeLessThan(8);
    }
  });

  it('sentado ou no banho, qualquer Red cabe na garrafa', () => {
    for (const figure of FIGURE_IDS)
      for (const [clip, times] of [
        ['squat', [0, 0.25, 0.5, 0.75, 1]],
        ['seated', [0, 0.3, 0.6]],
        ['bathe', [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]],
      ] as const)
        for (const t of times) {
          const { joints, headAt } = solve(clip, t, 'healthy', figure, 0);
          for (const [, , z] of [...joints, headAt])
            expect(Math.abs(z) * CHARACTER_SCALE, `${figure} ${clip} ${t}`).toBeLessThan(TOILET.radius - 3);
        }
  });

  it('a água só corre no banho, com a porta fechada, e cai do alto até o chão', () => {
    const toilets = toiletsOf(layout);
    const flows = (elapsed: number) => {
      slideToilets(toilets, [visitorAt(elapsed)], 16);
      return toilets[0]!.shower !== null;
    };
    // Primeiro se senta, e só depois de se levantar vem o banho
    for (let t = 0; t < VISIT.seconds; t += 0.1)
      if (flows(t)) expect([doorSlide(t), t > VISIT.rise.to], `${t}`).toEqual([0, true]);
    expect([flows(7), flows(13)]).toEqual([false, true]);
    // Chamado pelo jogador, pula para este instante: a água já está fechada
    expect(flows(VISIT.bathe.to)).toBe(false);
    for (let drop = 0; drop < SHOWER.drops; drop++) {
      expect(Math.abs(Math.sin(dropAngle(drop)) * TOILET.radius)).toBeLessThan(TOILET.door.half);
      for (let t = 1; t < 2; t += 0.05) {
        const height = dropHeight(drop, t)!;
        expect(height).toBeGreaterThanOrEqual(0);
        expect(height + SHOWER.length).toBeLessThanOrEqual(SHOWER.top);
      }
    }
  });

  it('a sombra só aparece onde a garrafa ou a porta escondem o Red', () => {
    expect(hiddenStrip(0)).toEqual({ from: -TOILET.radius, to: TOILET.radius });
    // Com a porta aberta, só a beirada da esquerda
    expect(hiddenStrip(1).to).toBe(-TOILET.door.half);
    expect(hiddenStrip(0.4).to).toBeLessThan(TOILET.radius / 2);
  });
});
