import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { LAB_POSTS } from '../../sim/furniture/index.ts';
import { CHARACTER_SCALE, isTravelling } from '../residents/characters.ts';
import { FIGURE_IDS, LENSES, solve, WORK_YAW } from '../residents/poses/index.ts';
import { ResidentMotion } from '../residents/ResidentMotion.ts';
import { World } from '../../sim/world/World.ts';
import { someone } from '../../sim/world/testHelpers.ts';
import { beamAt, chargeAt, CHEST, fireRays, growthRaysOf, ZAP } from './growthRay.ts';

describe('raio crescedor', () => {
  it('há um em cada módulo de laboratório', () => {
    for (const modules of [1, 2, 3]) {
      const layout = new Layout(readPlan([`i${'l'.repeat(modules)}|i`]));
      const room = layout.rooms.find(({ activity }) => activity === 'lab')!;
      expect(growthRaysOf(layout).map(({ x }) => x)).toEqual(layout.modulesOf(room));
    }
  });

  it('acende antes de disparar, dispara com os óculos já no rosto, e está apagado no começo e no fim', () => {
    for (let s = 0; s <= ZAP.end; s += 0.05) if (beamAt(s) > 0) {
      expect(s).toBeGreaterThan(ZAP.worn);
      expect(chargeAt(s)).toBeGreaterThan(0.9);
    }
    expect([chargeAt(0), beamAt(0), chargeAt(ZAP.end), beamAt(ZAP.end)]).toEqual([0, 0, 0, 0]);
    expect(beamAt((ZAP.fire + ZAP.cease) / 2)).toBe(1);
  });

  it('acerta o peito, com qualquer corpo', () => {
    for (const figure of FIGURE_IDS) for (let t = 0; t < 1; t += 0.05) {
      const { joints } = solve('shock', t, 'healthy', figure, WORK_YAW.shock);
      const [hip, chest] = [joints[0]!, joints[1]!].map(([x, y, z]) => ({
        x: LAB_POSTS.ray.x + x * CHARACTER_SCALE, y: y * CHARACTER_SCALE, depth: LAB_POSTS.ray.depth - z * CHARACTER_SCALE,
      })) as [Record<'x' | 'y' | 'depth', number>, Record<'x' | 'y' | 'depth', number>];
      expect(Math.abs(CHEST.x - chest.x), figure).toBeLessThan(5);
      // Entre a cintura e a altura dos ombros
      expect(CHEST.y, figure).toBeGreaterThan((hip.y + chest.y) / 2);
      expect(CHEST.y, figure).toBeLessThan(chest.y + 4);
      // À frente do tronco, e perto dele
      expect(chest.depth - CHEST.depth, figure).toBeGreaterThan(4);
      expect(chest.depth - CHEST.depth, figure).toBeLessThan(15);
    }
  });

  it('as mãos levam os óculos até o rosto, e só os soltam lá', () => {
    for (const figure of FIGURE_IDS) for (let t = 0.24; t <= 0.72; t += 0.04) {
      const { goggles, joints, headAt } = solve('goggles', t, 'healthy', figure, 0);
      const { at, worn } = goggles!;
      const center = at.map((v, i) => v + (headAt[i]! - v) * worn + LENSES[i]!);
      // 6,2 de cada lado, e a mão do punho aos dedos
      for (const hand of [5, 8]) expect(Math.hypot(...joints[hand]!.map((v, i) => v - center[i]!)), `${figure} ${t}`).toBeLessThan(8.5);
    }
    expect(solve('goggles', 0, 'healthy', 'male-slim', 0).goggles).toBeUndefined();
    for (const [clip, t] of [['goggles', 1], ['shock', 0.3], ['recover', 0], ['recover', 1]] as const) {
      expect(solve(clip, t, 'healthy', 'male-slim', 0).goggles!.worn).toBe(1);
    }
  });

  it('no jogo, o raio e o choque acontecem juntos, e ele some na hora se o Red é chamado', () => {
    const layout = new Layout(readPlan(['il|i']));
    const world = new World(17, layout);
    const resident = world.add(someone, 100)!;
    const room = layout.rooms.find(({ activity }) => activity === 'lab')!;
    world.send(resident.id, room.left + room.width / 2, 0);
    const rays = growthRaysOf(layout);
    const motion = new ResidentMotion(resident, layout);
    const area = { left: -1e6, right: 1e6, top: -1e6, bottom: 1e6 } as Parameters<ResidentMotion['update']>[3];
    let shots = 0;
    for (let i = 0; i < 3000; i++) {
      world.step();
      motion.update(1, 100, i * 100, area, (x, floor) => ({ x, y: floor, scale: 1 }));
      const operators = resident.state === 'doing' ? [resident] : [];
      fireRays(rays, operators, 100, i * 100);
      if (rays[0]!.beam > 0.5) {
        shots++;
        expect(motion.clip).toBe('shock');
      }
      if (isTravelling(motion.clip)) expect(rays[0]!.beam).toBe(0);
    }
    expect(shots).toBeGreaterThan(60);
    rays[0]!.power = rays[0]!.beam = 1;
    expect(fireRays(rays, [], 100, 0)).toBe(true);
    expect(rays[0]!.beam).toBe(0);
    expect(rays[0]!.power).toBeCloseTo(0.8);
  });

  it('na sala grande, cada Red dispara só o canhão do módulo dele', () => {
    const layout = new Layout(readPlan(['illl|i']));
    const rays = growthRaysOf(layout);
    const elapsed = (ZAP.fire + ZAP.cease) / 2;
    const subject = { spot: 'ray', state: 'doing', targetX: rays[1]!.x + LAB_POSTS.ray.x, targetFloor: 0, elapsed } as const;
    fireRays(rays, [subject], 16, 0);
    expect(rays.map(({ beam }) => beam)).toEqual([0, 1, 0]);
  });
});
