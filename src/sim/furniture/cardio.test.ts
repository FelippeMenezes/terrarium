import { describe, expect, it } from 'vitest';
import { innerHalf, ROOM_INNER } from '../../game/scenery/rooms.ts';
import { BACK_WALL, FREE_DEPTH } from '../aquarium/map.ts';
import { AIR, AIR_OUTLET, CARDIO, CARDIO_POSTS, CARDIO_TASKS, ledsOf, middlesOf, obstaclesOf, POWER, sizesOf, SPRINKLERS, WATER, workSpotsOf } from './index.ts';

describe('Sala de cardio', () => {
  const { treadmill, console: panel, bike, poster, medal, rope, towel, ball, mat } = CARDIO;
  /** O que fica no chão: meia largura e meia fundura. */
  const things = [
    { name: 'esteira', x: treadmill.x, depth: treadmill.depth, wide: treadmill.half + treadmill.radius, deep: panel.post + 5.6 },
    { name: 'bicicleta', x: bike.x + (bike.feet.back + bike.feet.front) / 2, depth: bike.depth, wide: (bike.feet.front - bike.feet.back) / 2 + bike.feet.radius, deep: bike.feet.half },
    { name: 'bolinha', ...ball, wide: ball.radius, deep: ball.radius },
    { name: 'atadura', ...mat, wide: mat.radius, deep: mat.radius },
  ];

  it('existe nos três tamanhos, com os dois aparelhos da pequena repetidos em cada módulo e nenhum obstáculo', () => {
    expect(sizesOf('cardio')).toEqual([1, 2, 3]);
    for (const modules of [1, 2, 3] as const) {
      expect(workSpotsOf('cardio', modules)).toEqual(middlesOf(modules).flatMap((middle) =>
        CARDIO_TASKS.map((kind) => ({ kind, x: middle + CARDIO_POSTS[kind].x, depth: CARDIO_POSTS[kind].depth }))));
      expect(obstaclesOf('cardio', modules)).toEqual([]);
    }
  });

  it('tudo o que está no chão cabe na sala, atrás de onde se caminha, e nada encosta em nada', () => {
    things.forEach(({ name, x, depth, wide, deep }, i) => {
      expect(Math.abs(x) + wide, name).toBeLessThan(innerHalf(1));
      expect(depth + deep, name).toBeLessThanOrEqual(BACK_WALL);
      expect(depth - deep, name).toBeGreaterThanOrEqual(FREE_DEPTH.cardio! + 10);
      for (const other of things.slice(i + 1)) {
        expect(Math.max(Math.abs(x - other.x) - wide - other.wide, Math.abs(depth - other.depth) - deep - other.deep), `${name} e ${other.name}`).toBeGreaterThanOrEqual(0);
      }
    });
  });

  it('de pé na esteira ou na bicicleta, a cabeça não bate no que pende do teto, em nenhum tamanho', () => {
    // O Red mais alto tem uns 91; em cima da esteira, mais 17
    const heads = [{ x: treadmill.x, depth: treadmill.depth }, { x: bike.x, depth: bike.depth }];
    for (const modules of [1, 2, 3] as const) {
      const { at, depth } = SPRINKLERS[modules];
      const hanging = [
        ...at.map((x) => ({ x, depth, radius: WATER.sprinkler.ring, y: ROOM_INNER.height - WATER.sprinkler.height })),
        { x: AIR_OUTLET[modules], depth: AIR.middle, radius: AIR.main + 14, y: ROOM_INNER.height - 30 },
        ...ledsOf(modules).map((x) => ({ x, depth: POWER.led.depth, radius: POWER.led.radius, y: ROOM_INNER.height - POWER.led.height - 8 })),
      ];
      for (const middle of middlesOf(modules)) for (const one of heads) for (const other of hanging) {
        expect(Math.max(Math.abs(middle + one.x - other.x) - 14 - other.radius, Math.abs(one.depth - other.depth) - 14 - other.radius, other.y - 115)).toBeGreaterThan(0);
      }
    }
  });

  it('o que está na parede fica abaixo do cano de água; a corda e a toalha, perto do chão, sem encostar nele (pedido do dono)', () => {
    const pipe = ROOM_INNER.height - WATER.drop - WATER.joint;
    for (const top of [poster.y + poster.halfTall, medal.hook, rope.y, towel.y + towel.halfTall]) expect(top + 3).toBeLessThan(pipe);
    // Os punhos da corda têm 20 de comprimento e 2,8 de raio
    for (const bottom of [rope.y - rope.drop - 22.8, towel.y - towel.halfTall]) {
      expect(bottom).toBeGreaterThan(8);
      expect(bottom).toBeLessThan(24);
    }
  });
});
