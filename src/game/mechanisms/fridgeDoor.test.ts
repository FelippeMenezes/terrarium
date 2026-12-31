import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { WALL_WIDTH } from '../../sim/aquarium/map.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { KITCHEN, KITCHEN_POSTS, ledsOf } from '../../sim/furniture/index.ts';
import { FRIDGE_SECONDS } from '../../sim/world/settings.ts';
import {
  DOOR_NAME, DOOR_OUTSIDE, doorOpening, doorPoint, FRIDGE_DOOR, fridgesOf, plateOutline, swingFridges,
} from './fridgeDoor.ts';

const layout = new Layout(readPlan(['i|c']));
const { stove } = KITCHEN;
const [middle] = layout.rooms.filter(({ activity }) => activity === 'cook').map(({ left, width }) => left + width / 2);
const visitor = (remaining: number) => (
  { spot: 'fridge', state: 'doing', targetX: middle! + KITCHEN_POSTS.fridge.x, targetFloor: 0, remaining }) as const;

describe('porta da geladeira', () => {
  it('abre quando alguém pega comida e fecha antes de ele sair', () => {
    const fridges = fridgesOf(layout);
    expect(fridges).toHaveLength(1);
    expect(swingFridges(fridges, [], 16, FRIDGE_SECONDS)).toBe(false);
    let widest = 0;
    for (let at = 0; at < FRIDGE_SECONDS; at += 0.016) {
      swingFridges(fridges, [visitor(FRIDGE_SECONDS - at)], 16, FRIDGE_SECONDS);
      widest = Math.max(widest, fridges[0]!.angle);
    }
    expect(widest).toBeGreaterThan(1.3);
    expect(fridges[0]!.angle).toBeLessThan(0.15);
    for (let i = 0; i < 60; i++) swingFridges(fridges, [], 16, FRIDGE_SECONDS);
    expect(fridges[0]!.angle).toBe(0);
  });

  it.each([
    ['i|c', 1],
    ['i|cc', 2],
  ] as const)('não atravessa a parede lateral, nem a sanduicheira, nem bate em quem a abre (%s)', (plan, modules) => {
    const place = new Layout(readPlan([plan]));
    const door = fridgesOf(place)[0]!;
    const room = place.rooms.find(({ activity }) => activity === 'cook')!;
    const half = room.width / 2;
    const module = room.left + half + ledsOf(modules)[0]!;
    const handle = Math.max(...DOOR_OUTSIDE.map(({ out }) => out[1]));
    const red = { x: module + KITCHEN_POSTS.fridge.x, depth: KITCHEN_POSTS.fridge.depth };
    for (let t = 0; t <= 1; t += 0.02) {
      const angle = 1.45 * doorOpening(t);
      // As quinas da porta e a ponta do puxador
      for (const [along, out] of [
        [0, 0],
        [0, FRIDGE_DOOR.thick],
        [FRIDGE_DOOR.width, 0],
        [FRIDGE_DOOR.width, FRIDGE_DOOR.thick],
        [FRIDGE_DOOR.width + 1.4, handle],
      ] as const) {
        const { x } = doorPoint({ ...door, angle }, along, out);
        expect(x).toBeGreaterThan(room.left + WALL_WIDTH);
        expect(x).toBeLessThan(module + stove.x - stove.halfWidth);
      }
      const edge = doorPoint({ ...door, angle }, FRIDGE_DOOR.width, 0);
      expect(Math.hypot(edge.x - red.x, edge.depth - red.depth)).toBeGreaterThan(10);
    }
  });
});

describe('desenho da porta', () => {
  it('o nome cabe no alto da porta, sem encostar no puxador, e as letras olham para fora', () => {
    const handle = DOOR_OUTSIDE[2]!;
    for (const { outline } of DOOR_NAME) {
      for (const [x, y] of outline) {
        expect(x).toBeGreaterThan(5);
        expect(x).toBeLessThan(FRIDGE_DOOR.width - 5);
        expect(y).toBeGreaterThan(handle.to[1] + 5);
        expect(y).toBeLessThan(FRIDGE_DOOR.height - 5);
      }
      // Área com sinal: positiva no sentido contrário ao do relógio, como o Machinery3D espera
      const area = outline.reduce((sum, [x, y], i) => {
        const [nextX, nextY] = outline[(i + 1) % outline.length]!;
        return sum + x * nextY - nextX * y;
      }, 0);
      expect(area).toBeGreaterThan(0);
    }
  });

  it('cada chapa tem um contorno sem dobras, no sentido contrário ao do relógio', () => {
    for (const plate of DOOR_OUTSIDE) {
      const outline = plateOutline(plate);
      const area = outline.reduce((sum, [x, y], i) => {
        const [a, b] = outline[(i + 1) % outline.length]!;
        return sum + (x * b - a * y) / 2;
      }, 0);
      expect(area).toBeGreaterThan(0);
      expect(plate.round * 2).toBeLessThanOrEqual(Math.min(plate.to[0] - plate.from[0], plate.to[1] - plate.from[1]));
    }
  });
});
