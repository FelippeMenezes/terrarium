import { describe, expect, it } from 'vitest';
import { innerHalf, ROOM_INNER } from '../../game/scenery/rooms.ts';
import { BACK_WALL, FREE_DEPTH } from '../aquarium/map.ts';
import { AIR, AIR_OUTLET, ledsOf, middlesOf, obstaclesOf, POWER, RANGE, RANGE_POSTS, RANGE_TASKS, sizesOf, SPRINKLERS, WATER, workSpotsOf } from './index.ts';

const { shot, target, sponge, counter, muffs, goggles, coaster, thimbles } = RANGE;
/** O que fica no chão, com as peças giradas dentro da caixa que as contém. */
const boxed = (half: number, deep: number, turn: number) => ({
  wide: half * Math.abs(Math.cos(turn)) + deep * Math.abs(Math.sin(turn)), deep: half * Math.abs(Math.sin(turn)) + deep * Math.abs(Math.cos(turn)),
});
const things = [
  ...RANGE_TASKS.flatMap((task) => ([['esponja', sponge], ['balcão', counter]] as const).map(([name, one]) => ({
    name: `${name} ${task}`, x: RANGE_POSTS[task].x + one.x, depth: RANGE_POSTS[task].depth + one.depth, ...boxed(one.halfWidth, one.half, one.turn),
  }))),
  { name: 'dedais', x: thimbles.x, depth: thimbles.depth, wide: thimbles.radius * 2 + 3, deep: thimbles.radius + 1.3 },
];

describe('Estande de tiro', () => {
  it('existe nos três tamanhos, com duas raias por módulo e nenhum obstáculo', () => {
    expect(sizesOf('range')).toEqual([1, 2, 3]);
    for (const modules of sizesOf('range')) {
      expect(workSpotsOf('range', modules)).toEqual(middlesOf(modules).flatMap((middle) =>
        RANGE_TASKS.map((kind) => ({ kind, x: middle + RANGE_POSTS[kind].x, depth: RANGE_POSTS[kind].depth }))));
      expect(obstaclesOf('range', modules)).toEqual([]);
    }
  });

  it('tudo o que está no chão cabe na sala, atrás de onde se caminha, sem encostar em outro', () => {
    for (const { name, x, depth, wide, deep } of things) {
      expect(Math.abs(x) + wide, name).toBeLessThan(innerHalf(1));
      expect(depth + deep, name).toBeLessThanOrEqual(BACK_WALL);
      expect(depth - deep, name).toBeGreaterThanOrEqual(FREE_DEPTH.range! + 10);
    }
    things.forEach((a, i) => things.slice(i + 1).forEach((b) => {
      const apart = Math.max(Math.abs(a.x - b.x) - a.wide - b.wide, Math.abs(a.depth - b.depth) - a.deep - b.deep);
      expect(apart, `${a.name} e ${b.name}`).toBeGreaterThanOrEqual(0);
    }));
  });

  it('quem chega ao posto vem reto da frente, sem atravessar nada', () => {
    for (const [task, post] of Object.entries(RANGE_POSTS)) for (const { name, x, depth, wide, deep } of things) {
      // Um corredor da largura do corpo, do vidro até o posto
      const clear = Math.max(Math.abs(post.x - x) - wide - 11, depth - deep - post.depth - 8);
      expect(clear, `${task} e ${name}`).toBeGreaterThanOrEqual(-4);
    }
    // O balcão é girado: a distância certa é a que se mede na linha do tiro
    expect(Math.hypot(counter.x, counter.depth) - counter.half).toBeGreaterThan(20);
  });

  it('cada um atira no seu alvo: ninguém fica na linha de tiro do outro', () => {
    const along = Math.hypot(shot.x, shot.depth);
    for (const task of RANGE_TASKS) for (const other of RANGE_TASKS) {
      if (task === other) continue;
      const [dx, dd] = [RANGE_POSTS[other].x - RANGE_POSTS[task].x, RANGE_POSTS[other].depth - RANGE_POSTS[task].depth];
      const off = Math.abs(dx * shot.depth - dd * shot.x) / along;
      expect(off).toBeGreaterThan(40);
    }
  });

  it('o cartão gira inteiro sem encostar na esponja nem no balcão, e ela segura os tiros', () => {
    // Do fio até a face da esponja
    const gap = (sponge.x - target.x) * Math.sin(sponge.turn) + (sponge.depth - target.depth) * Math.cos(sponge.turn) - sponge.half;
    expect(gap).toBeGreaterThan(target.halfWidth + 1);
    expect(Math.hypot(counter.x - target.x, counter.depth - target.depth) - Math.hypot(counter.halfWidth, counter.half)).toBeGreaterThan(target.halfWidth);
    expect(sponge.halfWidth).toBeGreaterThan(target.halfWidth);
    expect(sponge.height).toBeGreaterThan(target.y + target.bull + 20);
    expect(target.hook).toBeGreaterThan(target.y + target.halfTall);
    expect(counter.height).toBeLessThan(target.y + target.bull - 15);
  });

  it('o fio de cada alvo não encosta no que pende do teto', () => {
    for (const modules of sizesOf('range')) {
      const hanging = [
        ...SPRINKLERS[modules].at.map((x) => ({ x, depth: SPRINKLERS[modules].depth, radius: WATER.sprinkler.ring })),
        { x: AIR_OUTLET[modules], depth: AIR.middle, radius: AIR.main + 14 },
        ...ledsOf(modules).map((x) => ({ x, depth: POWER.led.depth, radius: POWER.led.radius })),
      ];
      for (const middle of middlesOf(modules)) for (const task of RANGE_TASKS) for (const { x, depth, radius } of hanging) {
        expect(Math.hypot(middle + RANGE_POSTS[task].x + target.x - x, RANGE_POSTS[task].depth + target.depth - depth)).toBeGreaterThan(radius + 5);
      }
    }
  });

  it('o que está na parede fica abaixo do cano de água, sem um tapar o outro', () => {
    const pipe = ROOM_INNER.height - WATER.drop - WATER.joint;
    expect(coaster.y + coaster.radius).toBeLessThan(pipe);
    expect(coaster.x - coaster.radius).toBeGreaterThan(-innerHalf(1));
    // O abafador e os óculos: entre as raias, à vista por cima de quem atira
    expect(muffs.x - muffs.reach).toBeGreaterThan(coaster.x + coaster.radius);
    expect(goggles.x - goggles.reach).toBeGreaterThan(muffs.x + muffs.reach);
    for (const { x, y, reach, drop } of [muffs, goggles]) {
      expect(y + 4).toBeLessThan(pipe);
      expect(y - drop).toBeGreaterThan(95);
      expect(x - reach).toBeGreaterThan(RANGE_POSTS.rifle.x + target.x + target.halfWidth);
      expect(x + reach).toBeLessThan(RANGE_POSTS.bow.x + target.x - target.halfWidth);
    }
    expect(coaster.y - coaster.radius).toBeGreaterThan(thimbles.height * 2);
  });
});
