import { describe, expect, it } from 'vitest';
import { innerHalf, ROOM_INNER } from '../../game/scenery/rooms.ts';
import { BACK_WALL, FREE_DEPTH } from '../aquarium/map.ts';
import { FACTORY, FACTORY_POSTS, FACTORY_TASKS, obstaclesOf, RACK_HALF, sizesOf, WATER, workSpotsOf } from './index.ts';

describe('Fábrica de armas', () => {
  const { printer, print, robot, drone, scraps, bench, meter, belt, caliper, blueprint, rack, keys } = FACTORY;
  /** 15: metade do corpo de um Red. */
  const BODY = 15;
  /** O que fica no chão: meia largura e meia fundura. */
  const things = [
    { name: 'impressora', ...printer, wide: printer.halfWidth, deep: printer.halfDepth },
    { name: 'robô', ...robot, depth: robot.depth - (robot.front - robot.back) / 2, wide: robot.halfWidth, deep: (robot.front + robot.back) / 2 },
    { name: 'drone', ...drone, wide: drone.half, deep: drone.half },
    { name: 'bancada', ...bench, wide: bench.halfWidth, deep: bench.halfDepth },
    { name: 'multímetro', ...meter, wide: meter.halfWidth, deep: meter.thick / 2 },
    { name: 'esteira', ...belt, wide: belt.halfWidth, deep: belt.halfDepth },
    ...scraps.at.map((one, i) => ({ name: `peças ${i + 1}`, ...one, wide: scraps.half, deep: scraps.half })),
  ];

  it('só existe no tamanho grande, com seis postos diferentes e nenhum obstáculo', () => {
    expect(sizesOf('factory')).toEqual([3]);
    expect(workSpotsOf('factory', 3).map(({ kind }) => kind)).toEqual([...FACTORY_TASKS]);
    expect(new Set(FACTORY_TASKS).size).toBe(6);
    expect(obstaclesOf('factory', 3)).toEqual([]);
  });

  it('tudo o que está no chão cabe na sala, atrás de onde se caminha', () => {
    for (const { name, x, depth, wide, deep } of things) {
      expect(Math.abs(x) + wide, name).toBeLessThan(innerHalf(3));
      expect(depth + deep, name).toBeLessThanOrEqual(BACK_WALL);
      expect(depth - deep, name).toBeGreaterThanOrEqual(FREE_DEPTH.factory! + 10);
    }
  });

  it('nenhum objeto do chão encosta em outro', () => {
    things.forEach((a, i) => things.slice(i + 1).forEach((b) => {
      const apart = Math.max(Math.abs(a.x - b.x) - a.wide - b.wide, Math.abs(a.depth - b.depth) - a.deep - b.deep);
      expect(apart, `${a.name} e ${b.name}`).toBeGreaterThanOrEqual(0);
    }));
  });

  it('quem trabalha não atravessa objeto nenhum', () => {
    for (const [task, post] of Object.entries(FACTORY_POSTS)) for (const { name, x, depth, wide, deep } of things) {
      const apart = Math.max(Math.abs(post.x - x) - wide, Math.abs(post.depth - depth) - deep);
      expect(apart, `${task} e ${name}`).toBeGreaterThanOrEqual(BODY);
    }
  });

  it('o robô da impressora tem o tamanho do REDBOT, está pela metade, e inteiro ainda caberia embaixo do trilho lá no alto', () => {
    // 86: a altura do REDBOT pronto
    const whole = 86 * print.scale;
    expect(print.scale).toBe(1);
    const made = (printer.nozzle - printer.bed) / whole;
    expect(made).toBeGreaterThan(0.45);
    expect(made).toBeLessThan(0.75);
    expect(printer.bed + whole).toBeLessThan(printer.top - 20);
  });

  it('o que está na parede fica abaixo do cano de água, sem se encostar', () => {
    const onWall = [
      { ...rack, wide: RACK_HALF, top: Math.max(...rack.y) + 6 },
      { ...blueprint, wide: blueprint.halfWidth, top: blueprint.y + blueprint.halfTall },
      { ...caliper, wide: caliper.halfWidth, top: caliper.y + 20 },
      { ...keys, wide: keys.gap * 2 + 5, top: keys.y + 3 },
    ];
    for (const { top } of onWall) expect(top).toBeLessThan(ROOM_INNER.height - WATER.drop - WATER.joint);
    onWall.slice(1).forEach((one, i) => expect(one.x - one.wide).toBeGreaterThan(onWall[i]!.x + onWall[i]!.wide));
  });
});
