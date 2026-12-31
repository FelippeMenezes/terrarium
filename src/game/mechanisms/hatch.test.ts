import { describe, expect, it } from 'vitest';
import { HATCH } from '../../sim/furniture/index.ts';
import { aroundHole } from '../scenery/hatchWall.ts';
import { BACK_WALL, DOOR_HALF, ROOM_INNER, WALL_WIDTH } from '../scenery/rooms.ts';
import { DAYLIGHT, LID, LID_RADIUS, lidAt, MOUTH } from './hatch.ts';

const turns = (open: number) => lidAt(open).angle / (Math.PI * 2);

describe('tampa da entrada', () => {
  it('tem o dobro da largura das outras portas (pedido do dono) e cabe na parede', () => {
    expect(HATCH.radius).toBe(DOOR_HALF * 2);
    const reach = HATCH.radius + HATCH.neck;
    expect(HATCH.depth - reach).toBeGreaterThan(0);
    expect(HATCH.depth + reach).toBeLessThan(ROOM_INNER.depth);
    expect(HATCH.radius + reach).toBeLessThan(ROOM_INNER.height);
  });

  it('primeiro desenrosca, sempre para o mesmo lado, e só solta é que sobe', () => {
    let before = lidAt(0);
    expect(before).toMatchObject({ angle: 0, up: 0 });
    for (let open = 0.01; open <= 1; open += 0.01) {
      const now = lidAt(open);
      expect(now.angle).toBeGreaterThanOrEqual(before.angle);
      expect(now.x).toBeLessThanOrEqual(before.x);
      // Só sai do lugar depois de passar do fim do gargalo
      if (now.up > 0) expect(now.x).toBeLessThan(MOUTH.to);
      before = now;
    }
    expect(turns(1)).toBe(2);
  });

  it('aberta, deixa a boca livre; e nunca atravessa a claridade nem sai da parede para a sala', () => {
    expect(lidAt(1).up).toBeGreaterThan(HATCH.radius * 2);
    expect(lidAt(1).x).toBeGreaterThan(DAYLIGHT.x);
    expect(lidAt(0).x).toBeLessThan(MOUTH.from);
  });

  it('o Red espera escondido atrás da claridade', () => {
    expect(HATCH.outside).toBeLessThan(DAYLIGHT.x - 25);
    expect(HATCH.inside).toBeGreaterThan(MOUTH.from);
  });

  it('nenhuma mancha passa da beirada da tampa', () => {
    for (const { points } of LID) for (const point of points) expect(Math.hypot(...point)).toBeLessThan(LID_RADIUS + 0.01);
  });

  it('a parede em volta cobre tudo, menos o buraco', () => {
    /** Área de um polígono, pela fórmula do cadarço. */
    const areaOf = (corners: [number, number][]) => Math.abs(corners.reduce((sum, [x, y], i) => {
      const [nextX, nextY] = corners[(i + 1) % corners.length]!;
      return sum + x * nextY - nextX * y;
    }, 0)) / 2;
    const wall = aroundHole().reduce((sum, corners) => sum + areaOf(corners), 0);
    const hole = Math.PI * HATCH.radius ** 2;
    expect(Math.abs(wall + hole - ROOM_INNER.height * BACK_WALL)).toBeLessThan(hole * 0.01);
    expect(WALL_WIDTH).toBeLessThan(MOUTH.from);
  });
});
