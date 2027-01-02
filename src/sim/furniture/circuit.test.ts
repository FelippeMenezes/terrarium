import { describe, expect, it } from 'vitest';
import { innerHalf, ROOM_INNER } from '../../game/scenery/rooms.ts';
import { BACK_WALL, FREE_DEPTH } from '../aquarium/map.ts';
import { CIRCUIT, CIRCUIT_POSTS, CIRCUIT_TASKS, middlesOf, obstaclesOf, sizesOf, TIRE_STAND, WATER, workSpotsOf } from './index.ts';

describe('Sala de circuito', () => {
  const { tire, anchor, cube, spare, note, timer, rope, climbs } = CIRCUIT;
  /** O que fica no chão: meia largura e meia fundura. O pneu ocupa o trecho inteiro. */
  const things = [
    { name: 'pneu', x: tire.x, depth: tire.depth, wide: tire.lying + tire.radius, deep: tire.radius },
    { name: 'pitão', ...anchor, wide: 8, deep: 8 },
    { name: 'cubo', ...cube, wide: cube.half * 1.3, deep: cube.half * 1.3 },
    { name: 'pneu de reserva', ...spare, wide: tire.radius, deep: tire.wide / 2 + 4 },
  ];

  it('existe nos três tamanhos, com os dois exercícios em cada módulo e nenhum obstáculo', () => {
    expect(sizesOf('circuit')).toEqual([1, 2, 3]);
    for (const modules of [1, 2, 3] as const) {
      expect(workSpotsOf('circuit', modules)).toEqual(middlesOf(modules).flatMap((middle) =>
        CIRCUIT_TASKS.map((kind) => ({ kind, x: middle + CIRCUIT_POSTS[kind].x, depth: CIRCUIT_POSTS[kind].depth }))));
      expect(obstaclesOf('circuit', modules)).toEqual([]);
    }
  });

  it('tudo cabe na sala, atrás de onde se caminha', () => {
    for (const { name, x, depth, wide, deep } of things) {
      expect(Math.abs(x) + wide, name).toBeLessThan(innerHalf(1));
      expect(depth + deep, name).toBeLessThanOrEqual(BACK_WALL);
      expect(depth - deep, name).toBeGreaterThanOrEqual(FREE_DEPTH.circuit! + 10);
    }
  });

  it('nenhum objeto do chão encosta em outro', () => {
    things.forEach((a, i) => things.slice(i + 1).forEach((b) => {
      const apart = Math.max(Math.abs(a.x - b.x) - a.wide - b.wide, Math.abs(a.depth - b.depth) - a.deep - b.deep);
      expect(apart, `${a.name} e ${b.name}`).toBeGreaterThanOrEqual(0);
    }));
  });

  it('quem joga o pneu cabe dos dois lados dele, sem encostar na parede nem na corda', () => {
    expect(tire.x + TIRE_STAND + 16).toBeLessThan(innerHalf(1));
    expect(tire.x - TIRE_STAND - 16).toBeGreaterThan(anchor.x);
    for (const side of [-1, 1]) for (const { name, x, depth, wide, deep } of things) {
      expect(Math.max(Math.abs(tire.x + side * TIRE_STAND - x) - wide, Math.abs(tire.depth - depth) - deep), name).toBeGreaterThanOrEqual(13);
    }
  });

  it('o que está na parede fica abaixo do cano de água, sem se sobrepor', () => {
    const pipe = ROOM_INNER.height - WATER.drop - WATER.joint;
    for (const top of [note.y + note.half, timer.y + timer.halfTall, climbs.pin + 8]) expect(top).toBeLessThan(pipe);
    expect(timer.x - timer.halfWidth).toBeGreaterThan(note.x + note.half);
    expect(climbs.x - climbs.apart - rope.radius).toBeGreaterThan(timer.x + timer.halfWidth);
    // As cordas não chegam ao pneu de reserva
    expect(climbs.y).toBeGreaterThan(tire.radius * 2);
  });
});
