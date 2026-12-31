import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { BUNK, bunksOf, CLOSET, closetsOf, type Modules, nearestTo } from '../../sim/furniture/index.ts';
import { CHANGE, changingDepth } from '../../sim/residents/changing.ts';
import { CHARACTER_SCALE } from '../residents/characters.ts';
import { FIGURE_IDS, solve } from '../residents/poses/index.ts';
import { ClosetDoors } from './ClosetDoors.ts';
import { closetOpening, jumpHeight, jumpSpin, knobPoint, leafPoint, LET_GO } from './closetVisit.ts';

const layout = new Layout(readPlan(['s|ss']));
const [small, large] = [layout.rooms[0]!, layout.rooms[1]!];
/** Ângulo das portas de cada armário: o do quarto pequeno e os dois do médio. */
const anglesOf = (doors: ClosetDoors) => doors.closets.map((closet) => doors.angle(closet));
const visitor = (elapsed: number) => ({ x: small.width / 2, floor: 0, spot: 'closet', state: 'doing', elapsed }) as const;
/** Instantes da troca, de 0,05 em 0,05 s. */
const times = Array.from({ length: CHANGE.seconds * 20 + 1 }, (_, i) => i / 20);

describe('Portas do armário', () => {
  it('só abrem com alguém trocando de roupa, e só as do armário dele', () => {
    const doors = new ClosetDoors(layout);
    doors.update(16, 1, [{ ...visitor(1.5), state: 'moving' }]);
    expect(anglesOf(doors)).toEqual([0, 0, 0]);
    const inLarge = closetsOf(large.modules).map((x) => large.left + large.width / 2 + x);
    [small.width / 2, ...inLarge].forEach((x, used) => {
      const only = new ClosetDoors(layout);
      only.update(16, 1, [{ ...visitor(1.5), x }]);
      expect(anglesOf(only).map((angle) => angle > Math.PI / 2)).toEqual([0, 1, 2].map((i) => i === used));
    });
  });

  it('terminam fechadas, e também se fecham quando quem trocava de roupa é chamado', () => {
    expect(closetOpening(0)).toBe(0);
    expect(closetOpening(CHANGE.seconds)).toBe(0);
    const doors = new ClosetDoors(layout);
    doors.update(16, 1, [visitor(1.5)]);
    for (let i = 0; i < 100; i++) doors.update(16, 1, []);
    expect(anglesOf(doors)).toEqual([0, 0, 0]);
    doors.update(16, 1, []);
    expect(doors.moving).toBe(false);
  });

  it('não batem no Red, que recua enquanto elas abrem, nem nos beliches', () => {
    for (const seconds of times) {
      const tip = leafPoint(closetOpening(seconds), CLOSET.halfWidth, 0);
      // O corpo tem uns 11 para a frente e 15 para cada lado
      if (tip.x < 15) expect(changingDepth(seconds) + 11).toBeLessThan(tip.depth);
      for (const modules of [1, 2, 3] as Modules[]) {
        for (const bunk of bunksOf(modules))
          expect(tip.x).toBeLessThan(Math.abs(bunk - nearestTo(bunk, closetsOf(modules))) - BUNK.ladderReach);
      }
    }
  });
});

describe('Salto da troca de roupa', () => {
  it('a roupa muda no ponto mais alto, e o giro termina de frente para o vidro', () => {
    expect(jumpHeight(CHANGE.dress)).toBeCloseTo(Math.max(...times.map(jumpHeight)));
    expect(jumpHeight(CHANGE.jump.from)).toBe(0);
    expect(jumpHeight(CHANGE.jump.to)).toBe(0);
    expect(jumpSpin(CHANGE.jump.from)).toBe(0);
    // De costas (meia volta) mais o giro: um número inteiro de voltas
    expect(((Math.PI + jumpSpin(CHANGE.seconds)) / (Math.PI * 2)) % 1).toBeCloseTo(0);
  });

  it('as mãos acompanham os puxadores até soltá-los', () => {
    for (const figure of FIGURE_IDS) {
      for (const seconds of times.filter((time) => time >= 0.4 && time <= LET_GO.from)) {
        const { joints } = solve('change', seconds / CHANGE.seconds, 'social', figure, 0);
        const { x, depth } = knobPoint(seconds);
        const [side, height, ahead] = joints[5]!;
        // Do punho ao meio dos dedos há uns 3,5
        const gap = Math.hypot(side - x / CHARACTER_SCALE, height - CLOSET.knob.height / CHARACTER_SCALE,
          ahead - (depth - changingDepth(seconds)) / CHARACTER_SCALE);
        expect(gap, `${figure} ${seconds}`).toBeLessThan(5);
      }
    }
  });

  it('no chão, o pé de apoio não patina enquanto ele recua', () => {
    for (const seconds of times.filter((time) => time < CHANGE.jump.from - 0.4)) {
      const world = (time: number) => solve('change', time / CHANGE.seconds, 'social', 'male-slim', 0).joints
        .filter((_, i) => i === 11 || i === 14)
        .map(([, height, ahead]) => ({ height, ahead: ahead + (changingDepth(time) - CLOSET.reach) / CHARACTER_SCALE }));
      const [now, next] = [world(seconds), world(seconds + 0.01)];
      // Sempre há pelo menos um pé parado
      expect(Math.min(...now.map(({ ahead }, i) => Math.abs(next[i]!.ahead - ahead)))).toBeLessThan(0.05);
    }
  });
});
