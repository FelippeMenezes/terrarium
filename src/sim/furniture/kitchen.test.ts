import { describe, expect, it } from 'vitest';
import { DOOR_HALF } from '../../game/scenery/rooms.ts';
import { BACK_WALL, CM, DOOR_DEPTH, FREE_DEPTH, MODULE_WIDTH, WALL_WIDTH } from '../aquarium/map.ts';
import {
  BUFFET_SIDE, DINER, EXHAUST, isStool, KITCHEN, KITCHEN_POSTS, ledsOf, MATCHBOX, pathLength, pointAlong, POWER, SHAKER, shakersOf,
  SERVED_PATHS, STOOL_PATHS, stoolAt, STOOLS, wallThingsOf, WATER, workSpotsOf,
} from './index.ts';
import { RED_WIDTH } from './testMeasures.ts';

describe('Cozinha', () => {
  const { fridge, stove, pan, buffet, dish, watch, calendar, shelves } = KITCHEN;
  const half = MODULE_WIDTH / 2 - WALL_WIDTH;
  const things = [
    { name: 'geladeira', x: fridge.x, wide: fridge.halfWidth, depth: fridge.depth, deep: fridge.halfDepth },
    {
      name: 'sanduicheira',
      x: stove.x,
      wide: stove.halfWidth,
      depth: (stove.front - stove.handle + stove.back) / 2,
      deep: (stove.back - stove.front + stove.handle) / 2,
    },
    { name: 'buffet', x: buffet.x, wide: buffet.halfWidth, depth: buffet.depth, deep: buffet.halfDepth },
  ];

  it('tudo cabe na sala menor, fora do caminho das portas', () => {
    for (const { name, x, wide, depth, deep } of things) {
      expect(Math.abs(x) + wide, name).toBeLessThan(half);
      expect(depth + deep, name).toBeLessThan(BACK_WALL);
      expect(depth - deep, name).toBeGreaterThan(DOOR_DEPTH + DOOR_HALF);
      expect(depth - deep, name).toBeGreaterThan(FREE_DEPTH.cook! + 15);
    }
  });

  it('nenhum objeto encosta em outro, e os altos passam embaixo do cano de água', () => {
    things.forEach((a, i) => things.slice(i + 1).forEach((b) => {
      expect(
        Math.max(Math.abs(a.x - b.x) - a.wide - b.wide, Math.abs(a.depth - b.depth) - a.deep - b.deep),
        `${a.name} e ${b.name}`,
      ).toBeGreaterThan(0);
    }));
    // O cano de caneta corre a 166 unidades do chão, junto à parede do fundo
    expect(Math.max(fridge.height + fridge.handle, stove.lid)).toBeLessThan(160);
  });

  it('tudo fica o mais à esquerda possível, sem encostar, e o fio passa entre a sanduicheira e o buffet', () => {
    const gaps = [
      fridge.x - fridge.halfWidth + half, stove.x - stove.halfWidth - fridge.x - fridge.halfWidth,
      buffet.x - buffet.halfWidth - stove.x - stove.halfWidth,
    ];
    for (const gap of gaps) {
      expect(gap).toBeGreaterThan(0.5);
      expect(gap).toBeLessThan(5.5);
    }
    expect(KITCHEN.cord - POWER.wire).toBeGreaterThan(0);
    expect(KITCHEN.cord + POWER.wire).toBeLessThan(gaps[2]!);
  });

  it('o exaustor fica entre a sanduicheira aberta e a geladeira, longe do fio', () => {
    expect(EXHAUST.y - EXHAUST.half).toBeGreaterThan(stove.lid + 2);
    expect(EXHAUST.x).toBe(stove.x);
    expect(EXHAUST.x - EXHAUST.half).toBeGreaterThan(fridge.x + fridge.halfWidth);
    // O fio da sanduicheira sobe pela parede à direita dela
    expect(EXHAUST.x + EXHAUST.half).toBeLessThan(stove.x + stove.halfWidth);
  });

  it('cada enfeite da parede fica entre o buffet e a mesa, longe do fio, do saleiro e da parede lateral', () => {
    const wide = { watch: watch.radius * 1.25, calendar: calendar.half, shelves: shelves.half };
    for (const modules of [1, 2, 3] as const) {
      const things = wallThingsOf(modules);
      expect(things).toHaveLength(modules);
      things.forEach(({ kind, x }, i) => {
        const from = x - ledsOf(modules)[i]!;
        expect(from, `sala ${modules}`).toBeGreaterThan(buffet.x);
        expect(from - wide[kind]).toBeGreaterThan(stove.x + stove.halfWidth + 10);
        expect(from + wide[kind]).toBeLessThan(half);
        for (const shaker of shakersOf(modules)) expect(Math.abs(x - shaker)).toBeGreaterThan(wide[kind] + SHAKER.radius);
      });
    }
    const pipe = 166 - WATER.joint;
    expect(watch.y + watch.radius * 1.2).toBeLessThan(pipe);
    expect(calendar.y + calendar.tall).toBeLessThan(pipe);
    // A comida mais alta tem 2 cm
    expect(shelves.high + 2.2 * CM).toBeLessThan(pipe);
    expect(shelves.high - shelves.thick - shelves.low).toBeGreaterThan(2.2 * CM);
  });

  it('a sala média tem um calendário e um relógio, e a grande, também as prateleiras', () => {
    expect(wallThingsOf(1).map(({ kind }) => kind)).toEqual(['watch']);
    expect(wallThingsOf(2).map(({ kind }) => kind)).toEqual(['calendar', 'watch']);
    expect(wallThingsOf(3).map(({ kind }) => kind)).toEqual(['calendar', 'watch', 'shelves']);
  });

  it('por módulo, uma geladeira, uma chapa e um buffet, e saleiros só entre os módulos', () => {
    for (const modules of [1, 2, 3] as const) {
      const kinds = workSpotsOf('cook', modules).map(({ kind }) => kind);
      for (const kind of ['fridge', 'stove', 'buffet']) expect(kinds.filter((one) => one === kind)).toHaveLength(modules);
      expect(shakersOf(modules)).toHaveLength(modules - 1);
      for (const x of shakersOf(modules)) for (const led of ledsOf(modules)) for (const thing of things) {
        expect(Math.abs(x - led - thing.x)).toBeGreaterThan(SHAKER.radius + thing.wide);
      }
    }
    expect(SHAKER.depth + SHAKER.radius).toBeLessThan(BACK_WALL);
  });

  it('cada módulo da cozinha tem mesa e duas cadeiras, longe da porta, de quem serve e do módulo seguinte', () => {
    for (const modules of [1, 2, 3] as const) {
      expect(workSpotsOf('cook', modules).filter(({ kind }) => isStool(kind))).toHaveLength(modules * 2);
    }
    // Do outro lado da mesa: o saleiro e a geladeira seguinte
    expect(MODULE_WIDTH / 2 - SHAKER.radius).toBeGreaterThan(DINER.table.x + DINER.table.radius + 10);
    expect(MODULE_WIDTH + fridge.x - fridge.halfWidth).toBeGreaterThan(DINER.table.x + DINER.table.radius + RED_WIDTH);
    const { table, stool } = DINER;
    expect(half - table.x - table.radius).toBeGreaterThan(0);
    expect(half - table.x - table.radius).toBeLessThan(4);
    const [front, back] = STOOLS.map(stoolAt) as [{ x: number; depth: number }, { x: number; depth: number }];
    expect(front.depth - stool.radius).toBeGreaterThan(DOOR_DEPTH + DOOR_HALF);
    expect(back.depth + stool.radius).toBeLessThan(BACK_WALL - 20);
    // A da frente fica diante do buffet, com espaço para um Red passar; a do fundo, ao lado dele
    expect(buffet.depth - buffet.halfDepth - front.depth - stool.radius).toBeGreaterThan(RED_WIDTH / 2);
    expect(back.x - stool.radius).toBeGreaterThan(buffet.x + buffet.halfWidth + RED_WIDTH / 2);
    const { x } = KITCHEN_POSTS.buffet;
    expect(table.x - table.radius - x).toBeGreaterThan(RED_WIDTH / 2 + 10);
    expect(x - stove.x - stove.halfWidth).toBeGreaterThan(RED_WIDTH / 2 + 10);
  });

  it('o caminho até cada cadeira contorna a mesa e a outra cadeira, e acaba com os pés entre a mesa e a rolha', () => {
    const { table, stool } = DINER;
    for (const [kind, path] of STOOLS.flatMap((one) => [[one, STOOL_PATHS[one]], [one, SERVED_PATHS[one]]] as const)) {
      const length = pathLength(path);
      const other = stoolAt(STOOLS.find((one) => one !== kind)!);
      for (let at = 0; at <= length; at += 2) {
        const { x, depth } = pointAlong(path, at);
        expect(Math.hypot(x - table.x, depth - table.depth)).toBeGreaterThan(table.radius + 8);
        expect(Math.hypot(x - other.x, depth - other.depth)).toBeGreaterThan(stool.radius + 12);
        // Ao lado do buffet, passa longe dele
        if (depth > buffet.depth - buffet.halfDepth) expect(x).toBeGreaterThan(buffet.x + buffet.halfWidth + 10);
      }
      const end = pointAlong(path, length);
      expect(Math.hypot(end.x - stoolAt(kind).x, end.depth - stoolAt(kind).depth)).toBeCloseTo(stool.ahead, 5);
    }
    // É pelo x que se sabe quem reservou qual lugar
    for (const modules of [1, 2, 3] as const) {
      const spots = workSpotsOf('cook', modules).map(({ x }) => x).sort((a, b) => a - b);
      for (let i = 1; i < spots.length; i++) expect(spots[i]! - spots[i - 1]!).toBeGreaterThan(2);
    }
  });

  it('quem pega comida fica ao lado do buffet, longe de quem serve e da mesa, de frente para a travessa', () => {
    const { x, depth, reach } = BUFFET_SIDE;
    const post = KITCHEN_POSTS.buffet;
    expect(Math.hypot(x - post.x, depth - post.depth)).toBeGreaterThan(RED_WIDTH);
    expect(x - buffet.x - buffet.halfWidth).toBeGreaterThan(15);
    expect(DINER.table.x - DINER.table.radius - x).toBeGreaterThan(15);
    // A comida está na travessa em que os cozinheiros servem
    expect(Math.hypot(reach.x - buffet.x - dish.x, reach.depth - buffet.depth - dish.depth)).toBeLessThan(dish.radius);
    // Ninguém passa por dentro dele ao ir para a cadeira de trás
    for (let at = 0; at < pathLength(STOOL_PATHS.stoolBack); at++) {
      const point = pointAlong(STOOL_PATHS.stoolBack, at);
      expect(Math.hypot(point.x - x, point.depth - depth)).toBeGreaterThan(20);
    }
  });

  it('os objetos têm o tamanho real', () => {
    const inCm = (units: number) => units / CM;
    expect(inCm(stove.halfWidth * 2)).toBeCloseTo(12.6, 5);
    expect(inCm(pan.radius * 2)).toBeCloseTo(4, 5);
    // A bancada é feita de caixas de fósforo inteiras: 3 x 2, em 3 camadas
    expect([MATCHBOX.length, MATCHBOX.width, MATCHBOX.height].map(inCm)).toEqual(
      [7.5, 3.5, 1.5].map((cm) => expect.closeTo(cm, 5)),
    );
    // Uma caixa por fileira: o comprimento dela é a largura da bancada
    expect((buffet.halfWidth * 2) / MATCHBOX.length).toBeCloseTo(1, 5);
    expect((buffet.halfDepth * 2) / MATCHBOX.width).toBeCloseTo(2, 5);
    expect(buffet.height / MATCHBOX.height).toBeCloseTo(3, 5);
    // O cooler é menor que o de verdade (25,5 x 18 x 24 cm), que não caberia na sala
    expect(inCm(fridge.halfWidth * 2)).toBeCloseTo(8.2, 5);
  });

  it('o buffet encosta na parede do fundo, entre a sanduicheira e a parede da direita, e quem serve cabe diante dele', () => {
    expect(BACK_WALL - buffet.depth - buffet.halfDepth).toBeLessThan(3);
    expect(buffet.x + buffet.halfWidth).toBeLessThan(half);
    expect(buffet.x - buffet.halfWidth).toBeGreaterThan(stove.x + stove.halfWidth + KITCHEN.cord + POWER.wire);
    const post = KITCHEN_POSTS.buffet;
    // Diante da bancada, e sem encostar na sanduicheira
    expect(post.x - stove.x - stove.halfWidth).toBeGreaterThan(RED_WIDTH / 2 + 10);
    expect(Math.abs(post.x - buffet.x)).toBeLessThan(buffet.halfWidth / 2);
    expect(post.x + RED_WIDTH / 2).toBeLessThan(half);
    expect(buffet.depth - buffet.halfDepth - post.depth).toBeGreaterThan(10);
    // A travessa em que põe a comida cabe no balcão
    expect(Math.abs(dish.x) + dish.radius).toBeLessThan(buffet.halfWidth);
    expect(Math.abs(dish.depth) + dish.radius).toBeLessThan(buffet.halfDepth);
  });
});
