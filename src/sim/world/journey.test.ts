import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { DOOR_DEPTH, WALL_WIDTH } from '../aquarium/map.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { BUNK } from '../furniture/index.ts';
import { crowded, someone } from './testHelpers.ts';
import { World } from './World.ts';

describe('andar pelo aquário', () => {
  it('só muda de andar dentro de um elevador', () => {
    const world = crowded(5);
    for (let i = 0; i < 40; i++) world.add(someone);
    let rides = 0;
    for (let i = 0; i < 3000; i++) {
      world.step();
      for (const { floor, previousFloor, x } of world.residents) {
        if (floor === previousFloor) continue;
        rides++;
        expect(world.layout.elevatorAt(x, Math.round(floor))?.x).toBe(x);
      }
    }
    expect(rides).toBeGreaterThan(0);
  });

  it('caminha para o fundo sem atravessar móveis, e usa o elevador na linha da porta', () => {
    const world = crowded(9);
    for (let i = 0; i < 40; i++) world.add(someone);
    let deepest = 0;
    for (let i = 0; i < 3000; i++) {
      world.step();
      for (const { x, floor, previousFloor, depth } of world.residents) {
        if (floor !== previousFloor) {
          expect(depth).toBe(DOOR_DEPTH);
          continue;
        }
        const [nearest, limit] = world.layout.depthRange(x, floor);
        expect(depth).toBeGreaterThanOrEqual(nearest);
        expect(depth).toBeLessThanOrEqual(limit);
        deepest = Math.max(deepest, depth);
      }
    }
    expect(deepest).toBeGreaterThanOrEqual(BUNK.standing);
  });

  it('só atravessa as paredes laterais pela porta', () => {
    const world = crowded(13);
    for (let i = 0; i < 40; i++) world.add(someone);
    let crossings = 0;
    for (let i = 0; i < 3000; i++) {
      world.step();
      for (const { x, previousX, floor, depth } of world.residents) {
        const inWall = world.layout.rooms.some((room) => room.floor === floor
          && [room.left, room.left + room.width - WALL_WIDTH].some((from) => x >= from && x <= from + WALL_WIDTH));
        if (!inWall || x === previousX) continue;
        crossings++;
        // Ao sair dela, já pode começar a virar: o vão tem 34 de cada lado
        expect(Math.abs(depth - DOOR_DEPTH)).toBeLessThanOrEqual(2);
      }
    }
    expect(crossings).toBeGreaterThan(0);
  });

  it('quem corre cobre mais que o dobro da distância de quem anda', () => {
    const world = crowded(29);
    for (let i = 0; i < 40; i++) world.add(someone);
    const fastest = { walking: 0, running: 0 };
    for (let i = 0; i < 2000; i++) {
      world.step();
      for (const { running, walked, previousWalked } of world.residents) {
        const key = running ? 'running' : 'walking';
        fastest[key] = Math.max(fastest[key], walked - previousWalked);
      }
    }
    expect(fastest.running).toBeGreaterThan(fastest.walking * 2);
  });

  it('troca de elevador quando um só não chega ao destino', () => {
    // O primeiro elevador só vai do andar 0 ao 1, e o segundo, do 1 ao 2.
    const layout = new Layout(readPlan(['s|', 'e|s|', '....i|']));
    const world = new World(2, layout);
    for (let i = 0; i < 10; i++) world.add(someone);
    const visited = new Set<number>();
    for (let i = 0; i < 6000; i++) {
      world.step();
      for (const { state, floor } of world.residents) if (state === 'doing') visited.add(floor);
    }
    expect([...visited].sort()).toEqual([0, 1, 2]);
  });

  it('ninguém nasce, entra nem passa em uma sala trancada', () => {
    const world = new World(47);
    for (let i = 0; i < 60; i++) world.add(someone);
    expect(world.layout.rooms.some(({ locked }) => locked)).toBe(true);
    for (let i = 0; i < 3000; i++) {
      world.step();
      for (const { x, floor, previousFloor } of world.residents) {
        // Dentro do elevador, passa pelos andares sem entrar em sala nenhuma
        if (floor === previousFloor && world.layout.roomAt(x, floor)?.locked)
          throw new Error(`Red em sala trancada, no passo ${i}`);
      }
    }
  });
});
