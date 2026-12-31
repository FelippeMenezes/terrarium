import { describe, expect, it } from 'vitest';
import { ROOM_INNER } from '../../game/scenery/rooms.ts';
import { BACK_WALL, CM, FREE_DEPTH, MODULE_WIDTH, WALL_WIDTH } from '../aquarium/map.ts';
import {
  AIR, drinkSpotsOf, FOUNTAIN, ledsOf, SPARE_PARTS, SPARE_TUBE, STATION, TOILET, toiletSpotsOf, TOWER_HALF, WATER,
  WATER_POSTS, workSpotsOf,
} from './index.ts';

describe('Sala de tratamento de água', () => {
  const { pump, filter, valve, bottle, riser, inlet } = STATION;
  /** Meia largura e meia fundura do que fica no chão. As pernas do filtro têm travessas, que passam um pouco delas. */
  const boxes = [
    { ...pump, wide: pump.halfWidth, deep: pump.halfDepth },
    { ...filter, wide: TOWER_HALF, deep: filter.radius + 6 },
    { ...bottle, wide: bottle.radius, deep: bottle.radius },
  ];

  it('tem 2, 4 ou 6 lugares: metade no filtro e metade no registro', () => {
    for (const modules of [1, 2, 3] as const) {
      const kinds = workSpotsOf('water', modules).map(({ kind }) => kind);
      expect(kinds.filter((kind) => kind === 'filter')).toHaveLength(modules);
      expect(kinds.filter((kind) => kind === 'valve')).toHaveLength(modules);
    }
  });

  it('tudo cabe na sala, atrás do caminho, sem encostar nos canos do teto', () => {
    const half = MODULE_WIDTH / 2 - WALL_WIDTH;
    for (const { x, depth, wide, deep } of boxes) {
      expect(Math.abs(x) + wide).toBeLessThan(half);
      expect(depth + deep).toBeLessThanOrEqual(BACK_WALL);
      expect(depth - deep).toBeGreaterThan(FREE_DEPTH.water! + 15);
    }
    expect(valve.front).toBeGreaterThan(FREE_DEPTH.water! + 15);
    // A garrafa é mais alta que o cano de água, mas passa na frente dele
    expect(bottle.height).toBeLessThan(ROOM_INNER.height - AIR.inset - AIR.main);
    expect(bottle.depth + bottle.radius).toBeLessThan(BACK_WALL - WATER.gap - WATER.joint);
    // O tubo que sobe dela cabe entre ela e a parede
    expect(riser.x - WATER.joint).toBeGreaterThan(bottle.x + bottle.radius);
    expect(riser.x + WATER.joint).toBeLessThan(half);
    expect(filter.top).toBeLessThan(ROOM_INNER.height - WATER.drop - WATER.joint);
  });

  it('a bomba fica encostada no alto da parede, e o cano sai de baixo dela', () => {
    const { bottom, depth } = pump;
    expect(depth + pump.halfDepth).toBe(BACK_WALL);
    const pipes = ROOM_INNER.height - WATER.drop - WATER.joint;
    expect(bottom + pump.height).toBeLessThan(pipes);
    expect(bottom + pump.height).toBeGreaterThan(pipes - 10);
    // Sobra cano à mostra entre a curva e a bomba, e o anel da parede não toca o chão
    expect(bottom - inlet.height - inlet.radius).toBeGreaterThan(25);
    expect(inlet.height - inlet.radius - 6).toBeGreaterThanOrEqual(0);
    expect(inlet.height - inlet.radius - 6).toBeLessThan(1);
    expect(Math.abs(inlet.x - pump.x) + inlet.radius).toBeLessThan(pump.halfWidth);
  });

  it('nenhum objeto encosta em outro', () => {
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
      const round = Math.hypot(a.x - b.x, a.depth - b.depth) - a.wide - b.wide;
      expect(
        Math.max(round, Math.abs(a.x - b.x) - a.wide - b.wide, Math.abs(a.depth - b.depth) - a.deep - b.deep),
      ).toBeGreaterThan(0);
    }));
  });

  it('tudo fica o mais à esquerda possível: a bomba junto à parede, e a garrafa quase encostada na torre', () => {
    const gap = pump.x - pump.halfWidth - 1.5 + MODULE_WIDTH / 2 - WALL_WIDTH;
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(4);
    const next = bottle.x - bottle.radius - filter.x - TOWER_HALF;
    expect(next).toBeGreaterThan(5);
    expect(next).toBeLessThan(10);
  });

  it('há um bebedouro por módulo: na frente da garrafa, embaixo do rótulo, e não é lugar de trabalho', () => {
    expect(([1, 2, 3] as const).map((modules) => drinkSpotsOf('water', modules).length)).toEqual([1, 2, 3]);
    expect(drinkSpotsOf('cook', 1)).toEqual([]);
    expect(workSpotsOf('water', 1).map(({ kind }) => kind).sort()).toEqual(['filter', 'valve']);
    const { height, tall, radius, depth, nozzle, apex } = FOUNTAIN;
    // O rótulo começa a 84 do chão: ver LABEL, em rooms.glsl
    expect(height + tall + nozzle.up).toBeLessThan(84);
    expect(apex).toBeGreaterThan(height + tall + nozzle.up);
    expect(bottle.depth - bottle.radius - depth - radius).toBeLessThan(0);
    expect(depth - radius).toBeGreaterThan(FREE_DEPTH.water! + 15);
    // Quem bebe cabe entre a torre e a bacia
    const { x } = drinkSpotsOf('water', 1)[0]!;
    expect(x - filter.x - TOWER_HALF).toBeGreaterThan(9.9);
  });

  it('há um banheiro por módulo: cabe entre a garrafa e a parede, ou a estação vizinha, e é igual à garrafa de água', () => {
    expect(([1, 2, 3] as const).map((modules) => toiletSpotsOf('water', modules).length)).toEqual([1, 2, 3]);
    expect(toiletSpotsOf('cook', 3)).toEqual([]);
    const { x, depth, radius, height, door, front, pipe } = TOILET;
    expect(x - riser.x).toBeGreaterThan(radius + WATER.joint + 3);
    expect(depth + radius).toBeLessThan(BACK_WALL);
    // O Red mais alto (10,6 cm) passa pela porta, e quem espera por ela não encosta na garrafa
    expect(door.height).toBeGreaterThan(10.6 * CM);
    expect(depth - radius - front).toBeGreaterThan(20);
    // Igual à garrafa de água
    expect([radius, height]).toEqual([STATION.bottle.radius, STATION.bottle.height]);
    // O cano desce ao lado da garrafa, sem encostar na bomba vizinha nem na parede, e entra na metade da altura
    expect(pipe.x - WATER.joint).toBeGreaterThan(radius);
    expect(x + pipe.x + WATER.joint).toBeLessThan(MODULE_WIDTH / 2 - WALL_WIDTH);
    expect(x + pipe.x + WATER.joint).toBeLessThan(MODULE_WIDTH + pump.x - pump.halfWidth);
    expect(pipe.height).toBe(height / 2);
  });

  it('as peças de reposição ficam fora do caminho, sem encostar em nada', () => {
    expect(([1, 2, 3] as const).map((modules) => SPARE_PARTS[modules].length)).toEqual([6, 12, 18]);
    for (const modules of [1, 2, 3] as const) {
      const parts = SPARE_PARTS[modules];
      const half = (modules * MODULE_WIDTH) / 2 - WALL_WIDTH;
      const spots = [...workSpotsOf('water', modules), ...drinkSpotsOf('water', modules), ...toiletSpotsOf('water', modules)];
      parts.forEach(({ kind, x, depth }, i) => {
        const name = `${modules}: ${kind} ${x}`;
        expect(depth, name).toBeGreaterThan(FREE_DEPTH.water! + 15);
        expect(Math.abs(x) + 9, name).toBeLessThan(half);
        // A linha por onde se vai até cada lugar, com o corpo de quem anda nela
        for (const spot of spots) expect(Math.abs(x - spot.x) > 28 || depth > spot.depth + 28, name).toBe(true);
        for (const led of ledsOf(modules)) {
          expect(Math.hypot(x - led - inlet.x, depth - pump.depth), name).toBeGreaterThan(inlet.radius + 20);
          expect(Math.hypot(x - led - bottle.x, depth - bottle.depth), name).toBeGreaterThan(bottle.radius + 14);
          expect(Math.abs(x - led - filter.x) > TOWER_HALF + 12 || depth < filter.depth - filter.radius - 20, name).toBe(true);
        }
        for (const led of ledsOf(modules))
          expect(Math.hypot(x - led - TOILET.x, depth - TOILET.depth), name).toBeGreaterThan(TOILET.radius + 14);
        parts
          .slice(i + 1)
          .forEach((other) =>
            expect(Math.hypot(x - other.x, depth - other.depth), `${name} e ${other.kind}`).toBeGreaterThan(17),
          );
      });
    }
  });

  it('os tubos de reposição encostam na parede sem atravessá-la, e passam na frente da bomba', () => {
    const wide = WATER.pipe * 1.2;
    for (const modules of [1, 2, 3] as const) {
      const tubes = SPARE_PARTS[modules].filter(({ kind }) => kind === 'tube');
      expect(tubes).toHaveLength(2);
      for (const { x, turn, depth } of tubes) {
        expect(x - Math.sin(turn) * SPARE_TUBE.length - WATER.pipe).toBeGreaterThan(-(modules * MODULE_WIDTH) / 2 + WALL_WIDTH);
        expect(depth + wide).toBeLessThan(pump.depth - pump.halfDepth - 1.5);
      }
    }
    // Os do fundo, dois por vão, cabem entre o cano do banheiro e a bomba do módulo seguinte
    for (const modules of [1, 2, 3] as const) {
      const back = SPARE_PARTS[modules].filter(({ kind }) => kind === 'tubeBack');
      expect(back).toHaveLength((modules - 1) * 2);
      back.forEach(({ x, turn }, i) => {
        const led = ledsOf(modules)[Math.floor(i / 2)]!;
        for (const at of [x, x - Math.sin(turn) * SPARE_TUBE.length]) {
          expect(at - wide).toBeGreaterThan(led + TOILET.x + TOILET.pipe.x + WATER.joint);
          expect(at + wide).toBeLessThan(led + MODULE_WIDTH + pump.x - pump.halfWidth - 1.5);
        }
      });
    }
    // Passam embaixo do cano de água do fundo
    expect(SPARE_TUBE.length).toBeLessThan(ROOM_INNER.height - WATER.drop - WATER.joint);
  });

  it('o registro fica no cano da bomba, e quem o gira não bate a cabeça nela nem na parede', () => {
    const { x, front, depth } = valve;
    expect(x).toBe(inlet.x);
    expect(front).toBeLessThan(depth);
    expect(depth).toBeLessThan(pump.depth - inlet.radius);
    // O volante cabe entre o chão e a bomba, e acima da curva do cano
    expect(valve.height + valve.radius).toBeLessThanOrEqual(pump.bottom);
    expect(valve.height - valve.radius).toBeGreaterThan(inlet.height + inlet.radius);
    expect(pump.depth - pump.halfDepth - front).toBeGreaterThan(15);
  });

  it('quem trabalha tem espaço: na frente da torre do filtro e ao lado do volante', () => {
    expect(WATER_POSTS.filter.x).toBe(0);
    expect(filter.depth - filter.radius - 6 - WATER_POSTS.filter.depth).toBeGreaterThan(20);
    expect(WATER_POSTS.valve.x - valve.radius).toBeGreaterThan(10);
    // Entre o volante e a torre
    expect(filter.x - TOWER_HALF - valve.x - WATER_POSTS.valve.x).toBeGreaterThan(20);
    for (const modules of [1, 2, 3] as const) {
      const [atFilter, atValve] = workSpotsOf('water', modules);
      expect(Math.abs(atValve!.x - atFilter!.x)).toBeGreaterThan(60);
    }
  });
});
