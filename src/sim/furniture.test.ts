import { describe, expect, it } from 'vitest';
import {
  AIR, AIR_OUTLET, BATTERY, BUNK, bunksOf, CHARGER, CLOSET, closetsOf, ladderSide, DINER, drinkSpotsOf, FOUNTAIN, EXHAUST, exhaustWalls, GEARS, isStool, ledsOf, LOOSE_BATTERIES, COIL, WIRE_COILS, COIL_TALL, coilBottom, GEAR_REACH, SPARE_GEARS, SPARE_MOTOR_ENDS, SPARE_MOTORS, MATCHBOX, type Modules, MOTOR, PHONE_BOX, PINION_HEIGHT, POWER, SPARE_TUBE, SPARE_PARTS, TOILET, toiletSpotsOf, spotsOf, SPRINKLERS, STATION, TOWER_HALF, WATER, WATER_POSTS, WHEEL, WHEEL_AXLE, WHEEL_REACH, wheelsOf, workSpotsOf, KITCHEN, KITCHEN_POSTS, SHAKER, shakersOf, wallThingsOf, pathLength, pointAlong, STOOL_PATHS, stoolAt, STOOLS,
} from './furniture';
import { DOOR_HEIGHT, DOOR_HALF, ROOM_INNER } from '../game/rooms';
import { BACK_WALL, CM, DOOR_DEPTH, FREE_DEPTH, MODULE_WIDTH, RED_HEIGHT_CM, WALL_WIDTH } from './map';

/** Largura de um Red, com os braços soltos. */
const RED_WIDTH = 54;

describe('Quarto', () => {
  it('o Red cabe deitado na caixa de smartphone', () => {
    expect(PHONE_BOX.length).toBeGreaterThan(RED_HEIGHT_CM * CM);
  });

  it.each([1, 2, 3] as Modules[])('com %i módulo(s), um Red passa entre um beliche e outro, e na frente do armário', (modules) => {
    const items = [
      ...bunksOf(modules).map((x) => {
        const [left, right] = ladderSide(x, modules) > 0 ? [BUNK.halfWidth, BUNK.ladderReach] : [BUNK.ladderReach, BUNK.halfWidth];
        return { from: x - left, to: x + right };
      }),
    ].sort((a, b) => a.from - b.from);
    for (let i = 1; i < items.length; i++) {
      const [before, after] = [items[i - 1]!.to, items[i]!.from];
      expect(after - before).toBeGreaterThan(RED_WIDTH);
      const closet = closetsOf(modules).find((x) => x > before && x < after);
      // Entre os dois beliches de um módulo fica o armário; entre dois módulos, nada
      expect(closet !== undefined).toBe(i % 2 === 1);
      if (closet !== undefined) expect(Math.min(closet - before, after - closet)).toBeGreaterThan(CLOSET.halfWidth);
    }
  });

  it('os quartos maiores são o pequeno repetido, móvel por móvel', () => {
    const small = spotsOf(1);
    for (const modules of [2, 3] as const) {
      const copies = ledsOf(modules).flatMap((middle) => small.map(({ kind, x }) => `${kind} ${middle + x}`));
      expect(spotsOf(modules).map(({ kind, x }) => `${kind} ${x}`).sort()).toEqual(copies.sort());
    }
  });

  it('cada módulo tem 4 camas, metade delas em cima, e um armário', () => {
    for (const modules of [1, 2, 3] as const) {
      const count = (kind: string) => spotsOf(modules).filter((spot) => spot.kind === kind).length;
      expect([count('lower'), count('upper'), count('closet')]).toEqual([modules * 2, modules * 2, modules]);
    }
  });

  it('os beliches da ponta encostam na parede, sem tapar a porta lateral', () => {
    for (const modules of [1, 2, 3] as const) {
      const wall = (modules * MODULE_WIDTH) / 2 - WALL_WIDTH;
      const outer = Math.max(...bunksOf(modules));
      const gap = wall - outer - BUNK.halfWidth;
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThan(3);
    }
    expect(BUNK.front).toBeGreaterThan(DOOR_DEPTH + DOOR_HALF);
  });

  it('os canudos de ar passam acima das portas, do armário e dos beliches', () => {
    // A saída do meio do teto é o ponto mais baixo: desce menos de 30 a partir do canudo principal
    const lowest = ROOM_INNER.height - AIR.inset - 30;
    // O lápis do beliche termina a 128 do chão (bunkBed, em rooms.glsl)
    expect(lowest).toBeGreaterThan(Math.max(128, DOOR_HEIGHT, CLOSET.height));
  });

  it('os canudos de ar não atravessam o teto, e a saída do meio fica dentro da sala', () => {
    expect(AIR.inset).toBeGreaterThan(AIR.main);
    expect(AIR.hole).toBeLessThan(AIR.main);
    expect(AIR.middle).toBeGreaterThan(0);
    expect(AIR.middle).toBeLessThan(BACK_WALL);
  });

  it('os fios passam entre os canudos de ar e o teto, sem encostar em nenhum dos dois', () => {
    expect(POWER.inset).toBeGreaterThan(POWER.wire);
    expect(POWER.inset + POWER.wire).toBeLessThan(AIR.inset - AIR.main);
    expect(POWER.copper).toBeLessThan(POWER.wire);
  });

  it('a LED fica entre o vidro e a saída de ar do meio do teto, sem encostar nela', () => {
    // O canudo dobra e ainda avança uns 15 para a frente
    expect(POWER.led.depth + POWER.led.radius).toBeLessThan(AIR.middle - 15 - AIR.main);
    expect(POWER.led.depth - POWER.led.radius).toBeGreaterThan(0);
  });

  it('há uma lâmpada por módulo, em lugares simétricos', () => {
    expect(ledsOf(1)).toEqual([0]);
    expect(ledsOf(2)).toEqual([-MODULE_WIDTH / 2, MODULE_WIDTH / 2]);
    expect(ledsOf(3)).toEqual([-MODULE_WIDTH, 0, MODULE_WIDTH]);
  });

  it('as portas do armário têm a grossura de uma caixa de creme dental achatada: 3 mm', () => {
    expect((CLOSET.thick / CM) * 10).toBeGreaterThan(2.9);
    expect((CLOSET.thick / CM) * 10).toBeLessThan(3.5);
  });

  it('o Red cabe entre o armário e os beliches, na frente das portas', () => {
    const front = BACK_WALL - CLOSET.deep - CLOSET.thick;
    expect(CLOSET.reach).toBeLessThan(front);
    expect(CLOSET.clear).toBeLessThan(front - CLOSET.halfWidth);
    expect(CLOSET.clear).toBeGreaterThan(BUNK.standing);
  });
});

describe('Encanamento contra incêndio', () => {
  it('na sala menor, a LED fica no centro, com a saída de ar de um lado e o sprinkler do outro', () => {
    expect(ledsOf(1)).toEqual([0]);
    expect(AIR_OUTLET[1]).toBeLessThan(0);
    expect(SPRINKLERS[1].at).toEqual([-AIR_OUTLET[1]]);
  });

  it('na sala média, há um sprinkler entre cada LED e a saída de ar', () => {
    const [left, right] = SPRINKLERS[2].at;
    expect(left).toBe(-right!);
    expect(right).toBeGreaterThan(AIR_OUTLET[2]);
    expect(right).toBeLessThan(ledsOf(2)[1]!);
  });

  it('as emendas do cano são iguais dos dois lados, e nenhum tubo é maior que uma caneta', () => {
    for (const modules of [1, 2, 3] as const) {
      const { at, tube } = SPRINKLERS[modules];
      expect(tube).toBeLessThan(14 * CM);
      if (at.length > 1) expect((at[1]! - at[0]!) % tube).toBe(0);
    }
  });

  it('na sala maior, há um sprinkler entre cada duas LEDs, alinhado com elas', () => {
    const leds = ledsOf(3);
    expect(SPRINKLERS[3].at).toEqual([(leds[0]! + leds[1]!) / 2, (leds[1]! + leds[2]!) / 2]);
    expect(SPRINKLERS[3].depth).toBe(POWER.led.depth);
  });

  it('o cano passa entre o canudo de ar e o armário, e o ramal, na frente do canudo', () => {
    expect(WATER.drop - WATER.joint).toBeGreaterThan(AIR.inset + AIR.main);
    expect(ROOM_INNER.height - WATER.drop - WATER.joint).toBeGreaterThan(Math.max(CLOSET.height, DOOR_HEIGHT));
    expect(WATER.rise - WATER.joint).toBeGreaterThan(AIR.inset + AIR.main);
    expect(WATER.gap).toBeGreaterThan(WATER.joint);
    // O ramal passa por baixo dos fios do teto
    expect(WATER.inset - WATER.pipe).toBeGreaterThan(POWER.inset + POWER.wire);
  });

  it('ninguém bate a cabeça no sprinkler nem na saída de ar: nem na escada do beliche, nem na roda', () => {
    const { ring, height } = WATER.sprinkler;
    for (const modules of [1, 2, 3] as const) {
      for (const bunk of bunksOf(modules)) {
        const ladder = bunk + ladderSide(bunk, modules) * BUNK.ladder;
        for (const x of SPRINKLERS[modules].at) expect(Math.abs(x - ladder)).toBeGreaterThan(RED_WIDTH / 2 + ring);
        expect(Math.abs(AIR_OUTLET[modules] - ladder)).toBeGreaterThan(RED_WIDTH / 2 + AIR.main);
      }
    }
    expect(ROOM_INNER.height - height).toBeGreaterThan(WHEEL_AXLE + WHEEL_REACH);
  });
});

describe('Sala de gerar energia', () => {
  it('tem 2, 4 ou 6 rodas, conforme o tamanho', () => {
    expect(([1, 2, 3] as const).map((modules) => wheelsOf(modules).length)).toEqual([2, 4, 6]);
  });

  it('as rodas não encostam na parede, no teto nem uma na outra', () => {
    for (const modules of [1, 2, 3] as const) {
      const wheels = wheelsOf(modules);
      expect((modules * MODULE_WIDTH) / 2 - WALL_WIDTH - Math.max(...wheels)).toBeGreaterThan(WHEEL_REACH);
      for (let i = 1; i < wheels.length; i++) expect(wheels[i]! - wheels[i - 1]!).toBeGreaterThan(WHEEL_REACH * 2);
    }
    expect(WHEEL_AXLE - WHEEL_REACH).toBeGreaterThan(0);
    expect(WHEEL_AXLE + WHEEL_REACH).toBeLessThan(ROOM_INNER.height - AIR.inset - AIR.main);
  });

  it('o carregador cabe atrás das rodas e embaixo dos canudos, com as quatro pilhas dentro', () => {
    expect(BACK_WALL - CHARGER.depth).toBeGreaterThan(WHEEL.front + WHEEL.width);
    expect(CHARGER.height).toBeLessThan(ROOM_INNER.height - AIR.inset - AIR.main);
    expect(Math.max(...BATTERY.at) + BATTERY.radius).toBeLessThan(CHARGER.halfWidth);
    for (let i = 1; i < BATTERY.at.length; i++) expect(BATTERY.at[i]! - BATTERY.at[i - 1]!).toBeGreaterThan(BATTERY.radius * 2);
  });

  it('as pilhas soltas ficam fora do caminho, sem encostar nas rodas nem uma na outra', () => {
    expect(([1, 2, 3] as const).map((modules) => LOOSE_BATTERIES[modules].length)).toEqual([1, 3, 4]);
    for (const modules of [1, 2, 3] as const) {
      const boxes = LOOSE_BATTERIES[modules].map(({ x, depth, turn }) => {
        const [cos, sin] = turn === 'standing' ? [0, 0] : [Math.cos(turn), Math.abs(Math.sin(turn))];
        const half = BATTERY.length / 2 + 1;
        return { x, depth, wide: cos * half + BATTERY.radius * (cos ? sin : 1), deep: sin * half + BATTERY.radius };
      });
      for (const { x, depth, wide, deep } of boxes) {
        // Metade do corpo de quem passa o mais perto possível
        expect(depth - deep).toBeGreaterThan(FREE_DEPTH.generate! + 15);
        expect(depth + deep).toBeLessThan(BACK_WALL - CHARGER.depth);
        // O suporte da roda vai até 42 de cada lado do eixo (generator, em rooms.glsl)
        for (const wheel of wheelsOf(modules)) expect(Math.abs(x - wheel) - wide).toBeGreaterThan(42);
      }
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
        expect(Math.max(Math.abs(a.x - b.x) - a.wide - b.wide, Math.abs(a.depth - b.depth) - a.deep - b.deep)).toBeGreaterThan(0);
      }));
    }
  });

  it('os rolos de fio cabem entre as pilhas soltas e as rodas, fora do caminho', () => {
    expect(([1, 2, 3] as const).map((modules) => WIRE_COILS[modules].length)).toEqual([3, 11, 17]);
    const wide = COIL.radius + POWER.wire;
    for (const modules of [1, 2, 3] as const) for (const coil of WIRE_COILS[modules]) {
      const { x, depth, level, turn } = coil;
      // A ponta solta só existe nos de baixo
      const tail = level ? 0 : COIL.tail;
      const end = {
        x: x + Math.cos(turn) * COIL.radius - Math.sin(turn) * tail,
        depth: depth - Math.sin(turn) * COIL.radius - Math.cos(turn) * tail,
      };
      expect(Math.min(depth - wide, end.depth)).toBeGreaterThan(FREE_DEPTH.generate! + 15);
      expect(depth + wide).toBeLessThan(BACK_WALL - CHARGER.depth);
      // A roda é redonda: quanto mais alto o rolo, mais ela chega perto. No chão, o que conta é o suporte
      const across = Math.sqrt(WHEEL_REACH ** 2 - (WHEEL_AXLE - coilBottom(coil) - COIL_TALL) ** 2);
      for (const wheel of wheelsOf(modules)) {
        expect(Math.min(Math.abs(x - wheel) - wide, Math.abs(end.x - wheel))).toBeGreaterThan(depth - wide < WHEEL.front + WHEEL.width ? Math.max(42, across) : 42);
      }
      for (const battery of LOOSE_BATTERIES[modules]) {
        const [cos, sin] = battery.turn === 'standing' ? [0, 0] : [Math.cos(battery.turn), Math.abs(Math.sin(battery.turn))];
        const half = BATTERY.length / 2 + 1;
        expect(Math.max(
          Math.abs(x - battery.x) - cos * half - BATTERY.radius * (cos ? sin : 1),
          Math.abs(depth - battery.depth) - sin * half - BATTERY.radius,
        ) - wide).toBeGreaterThan(0);
      }
    }
  });

  it('as engrenagens de reserva, nas salas média e maior, ficam embaixo dos rolos, longe das rodas e do caminho', () => {
    expect(([1, 2, 3] as const).map((modules) => SPARE_GEARS[modules].length)).toEqual([0, 2, 3]);
    for (const modules of [2, 3] as const) for (const { x, depth } of SPARE_GEARS[modules]) {
      expect(depth - GEAR_REACH).toBeGreaterThan(FREE_DEPTH.generate! + 15);
      expect(depth + GEAR_REACH).toBeLessThan(BACK_WALL - CHARGER.depth);
      // O suporte da roda vai até 42 no chão; nessa altura, a roda é mais estreita que ele
      for (const wheel of wheelsOf(modules)) expect(Math.abs(x - wheel) - GEAR_REACH).toBeGreaterThan(42);
      // Dois rolos em cima, que não passam da beirada dela
      const above = WIRE_COILS[modules].filter(({ onGear, ...coil }) => onGear && Math.hypot(coil.x - x, coil.depth - depth) < 3);
      expect(above.map(coilBottom)).toEqual([GEARS.gear.thick, GEARS.gear.thick + COIL_TALL]);
      expect(COIL.radius + POWER.wire + 3).toBeLessThan(GEAR_REACH);
      // Os do chão não encostam nela
      for (const coil of WIRE_COILS[modules]) {
        if (!coil.onGear) expect(Math.hypot(coil.x - x, coil.depth - depth)).toBeGreaterThan(GEAR_REACH + COIL.radius + POWER.wire);
      }
    }
  });

  it('os motorzinhos de reserva, um por carregador, não encostam em nada nem entram no caminho', () => {
    for (const modules of [1, 2, 3] as const) {
      expect(SPARE_MOTORS[modules]).toHaveLength(modules);
      for (const { x, depth, turn, bottom = 0 } of SPARE_MOTORS[modules]) {
        // Os cantos da lata, do pinhão e da tampa de trás, vistos de cima
        const corners = [
          [MOTOR.radius, MOTOR.length / 2], [MOTOR.radius, -MOTOR.length / 2],
          [GEARS.pinion.radius + 1, SPARE_MOTOR_ENDS.front], [MOTOR.radius * 0.72, -SPARE_MOTOR_ENDS.back],
        ].flatMap(([wide, ahead]) => [-wide!, wide!].map((side) => ({
          x: x + Math.cos(turn) * side + Math.sin(turn) * ahead!,
          depth: depth + Math.sin(turn) * side - Math.cos(turn) * ahead!,
        })));
        const across = Math.sqrt(WHEEL_REACH ** 2 - (WHEEL_AXLE - bottom - 2 * MOTOR.radius) ** 2);
        for (const corner of corners) {
          expect(corner.depth).toBeGreaterThan(FREE_DEPTH.generate! + 15);
          // Atrás dele passam os fios das rodas, junto ao carregador
          expect(corner.depth).toBeLessThan(BACK_WALL - CHARGER.depth - 8);
          for (const wheel of wheelsOf(modules)) expect(Math.abs(corner.x - wheel)).toBeGreaterThan(Math.max(42, across));
        }
        // Distância de um ponto até o contorno do motor, tomado como um retângulo da largura da lata
        const gap = (at: { x: number; depth: number }) => {
          const [dx, dz] = [at.x - x, depth - at.depth];
          const [side, ahead] = [Math.cos(turn) * dx - Math.sin(turn) * dz, Math.sin(turn) * dx + Math.cos(turn) * dz];
          return Math.hypot(
            Math.max(0, Math.abs(side) - MOTOR.radius),
            Math.max(0, ahead - SPARE_MOTOR_ENDS.front, -ahead - SPARE_MOTOR_ENDS.back),
          );
        };
        // Se não está no chão, está em cima de um rolo só, com o meio dele bem apoiado
        const under = WIRE_COILS[modules].filter((coil) => bottom && Math.hypot(coil.x - x, coil.depth - depth) < COIL.radius / 2);
        expect(under.map((coil) => coilBottom(coil) + COIL_TALL)).toEqual(bottom ? [bottom] : []);
        for (const coil of WIRE_COILS[modules]) if (!under.includes(coil)) expect(gap(coil)).toBeGreaterThan(COIL.radius + POWER.wire);
        for (const gear of SPARE_GEARS[modules]) expect(gap(gear)).toBeGreaterThan(GEAR_REACH);
        for (const battery of LOOSE_BATTERIES[modules]) {
          const reach = battery.turn === 'standing' ? 0 : Math.cos(battery.turn) * (BATTERY.length / 2 + 1) + Math.abs(Math.sin(battery.turn)) * BATTERY.radius;
          for (const corner of corners) expect(Math.abs(corner.x - battery.x)).toBeGreaterThan(Math.max(reach, BATTERY.radius));
        }
      }
    }
  });

  it('as engrenagens cabem na roda: a creme presa aos raios, e o pinhão atrás deles', () => {
    const { gear, pinion } = GEARS;
    const back = WHEEL.front + WHEEL.width;
    expect(gear.front).toBeLessThan(back - WHEEL.bar);
    expect(pinion.front).toBeGreaterThan(back + WHEEL.bar);
    expect(gear.front + gear.thick).toBe(pinion.front + pinion.thick);
    // Dentes do mesmo tamanho: senão, não se encaixariam
    expect(gear.radius / gear.teeth).toBeCloseTo(pinion.radius / pinion.teeth);
    // O pinhão aparece por cima da cabeça de quem corre
    expect(PINION_HEIGHT).toBeGreaterThan(WHEEL.step + RED_HEIGHT_CM * CM);
  });

  it('um Red cabe em pé na roda, com folga para o passo da corrida', () => {
    expect(WHEEL.radius * 2).toBeGreaterThan(RED_HEIGHT_CM * CM * 1.25);
  });

  it('a roda deixa livre a passagem das portas, e o motor cabe atrás dela', () => {
    expect(WHEEL.front).toBeGreaterThan(DOOR_DEPTH + DOOR_HALF);
    expect(GEARS.gear.front + GEARS.gear.thick + MOTOR.length).toBeLessThan(BACK_WALL);
  });
});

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
      expect(Math.max(round, Math.abs(a.x - b.x) - a.wide - b.wide, Math.abs(a.depth - b.depth) - a.deep - b.deep)).toBeGreaterThan(0);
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
        for (const led of ledsOf(modules)) expect(Math.hypot(x - led - TOILET.x, depth - TOILET.depth), name).toBeGreaterThan(TOILET.radius + 14);
        parts.slice(i + 1).forEach((other) => expect(Math.hypot(x - other.x, depth - other.depth), `${name} e ${other.kind}`).toBeGreaterThan(17));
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

describe('Cozinha', () => {
  const { fridge, stove, pan, buffet, dish, watch, calendar, shelves } = KITCHEN;
  const half = MODULE_WIDTH / 2 - WALL_WIDTH;
  const things = [
    { name: 'geladeira', x: fridge.x, wide: fridge.halfWidth, depth: fridge.depth, deep: fridge.halfDepth },
    { name: 'sanduicheira', x: stove.x, wide: stove.halfWidth, depth: (stove.front - stove.handle + stove.back) / 2, deep: (stove.back - stove.front + stove.handle) / 2 },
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
      expect(Math.max(Math.abs(a.x - b.x) - a.wide - b.wide, Math.abs(a.depth - b.depth) - a.deep - b.deep), `${a.name} e ${b.name}`).toBeGreaterThan(0);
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
    for (const kind of STOOLS) {
      const path = STOOL_PATHS[kind];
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

  it('os objetos têm o tamanho real', () => {
    const inCm = (units: number) => units / CM;
    expect(inCm(stove.halfWidth * 2)).toBeCloseTo(12.6, 5);
    expect(inCm(pan.radius * 2)).toBeCloseTo(4, 5);
    // A bancada é feita de caixas de fósforo inteiras: 3 x 2, em 3 camadas
    expect([MATCHBOX.length, MATCHBOX.width, MATCHBOX.height].map(inCm)).toEqual([7.5, 3.5, 1.5].map((cm) => expect.closeTo(cm, 5)));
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

describe('Exaustores', () => {
  it('ficam nas laterais de toda sala, menos nas de vidro, e na cozinha, também no fundo', () => {
    expect((['cook', 'glass', 'sleep', 'idle', 'generate', 'water'] as const).map(exhaustWalls))
      .toEqual([['back', 'sides'], [], ['sides'], ['sides'], ['sides'], ['sides']]);
    // O cano de caneta corre a 166 unidades do chão, junto à parede do fundo
    expect(EXHAUST.y + EXHAUST.half).toBeLessThan(166 - WATER.joint - 2);
  });

  it('nas laterais, cabem entre a porta, o vidro e o primeiro beliche', () => {
    expect(EXHAUST.y - EXHAUST.half).toBeGreaterThan(DOOR_HEIGHT + 15);
    expect(EXHAUST.depth - EXHAUST.half).toBeGreaterThan(10);
    expect(EXHAUST.depth + EXHAUST.half).toBeLessThan(BUNK.front);
  });
});
