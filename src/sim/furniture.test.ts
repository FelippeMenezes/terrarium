import { describe, expect, it } from 'vitest';
import {
  AIR, AIR_OUTLET, BATTERY, BUNK, CHARGER, CLOSET, DORMITORY, GEARS, ledsOf, LOOSE_BATTERIES, type Modules, MOTOR, PHONE_BOX, PINION_HEIGHT, POWER, SPARE_BOTTLE, spareBottlesOf, spotsOf, SPRINKLERS, STATION, WATER, WATER_POSTS, WHEEL, WHEEL_AXLE, WHEEL_REACH, wheelsOf, workSpotsOf,
} from './furniture';
import { DOOR_HEIGHT, DOOR_HALF, ROOM_INNER } from '../game/rooms';
import { BACK_WALL, CM, DOOR_DEPTH, FREE_DEPTH, MODULE_WIDTH, RED_HEIGHT_CM, WALL_WIDTH } from './map';

/** Largura de um Red, com os braços soltos. */
const RED_WIDTH = 54;

describe('Quarto', () => {
  it('o Red cabe deitado na caixa de smartphone', () => {
    expect(PHONE_BOX.length).toBeGreaterThan(RED_HEIGHT_CM * CM);
  });

  it.each([1, 2, 3] as Modules[])('com %i módulo(s), um Red passa entre um beliche e outro, e na frente do closet', (modules) => {
    const items = [
      ...DORMITORY[modules].bunks.map((x) => {
        const [left, right] = x < 0 ? [BUNK.halfWidth, BUNK.ladderReach] : [BUNK.ladderReach, BUNK.halfWidth];
        return { from: x - left, to: x + right };
      }),
    ].sort((a, b) => a.from - b.from);
    for (let i = 1; i < items.length; i++) {
      const [before, after] = [items[i - 1]!.to, items[i]!.from];
      expect(after - before).toBeGreaterThan(RED_WIDTH);
      if (before < 0 && after > 0) expect(Math.min(-before, after)).toBeGreaterThan(CLOSET.halfWidth);
    }
  });

  it('cada módulo tem 4 camas, metade delas em cima', () => {
    for (const modules of [1, 2, 3] as const) {
      const count = (kind: string) => spotsOf(modules).filter((spot) => spot.kind === kind).length;
      expect([count('lower'), count('upper'), count('closet')]).toEqual([modules * 2, modules * 2, 1]);
    }
  });

  it('os beliches da ponta encostam na parede, sem tapar a porta lateral', () => {
    for (const modules of [1, 2, 3] as const) {
      const wall = (modules * MODULE_WIDTH) / 2 - WALL_WIDTH;
      const outer = Math.max(...DORMITORY[modules].bunks);
      const gap = wall - outer - BUNK.halfWidth;
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThan(3);
    }
    expect(BUNK.front).toBeGreaterThan(DOOR_DEPTH + DOOR_HALF);
  });

  it('os canudos de ar passam acima das portas, do closet e dos beliches', () => {
    // A saída do meio do teto é o ponto mais baixo: desce menos de 30 a partir do canudo principal
    const lowest = ROOM_INNER.height - AIR.inset - 30;
    // O lápis do beliche termina a 128 do chão (bunkBed, em rooms.glsl)
    expect(lowest).toBeGreaterThan(Math.max(128, DOOR_HEIGHT, CLOSET.height + 7));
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

  it('dentro do closet, o Red fica todo atrás da parede do fundo', () => {
    const body = 20;
    expect(CLOSET.inside - body).toBeGreaterThan(BACK_WALL);
    expect(CLOSET.inside + body).toBeLessThan(BACK_WALL + CLOSET.deep);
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

  it('o cano passa entre o canudo de ar e o closet, e o ramal, na frente do canudo', () => {
    expect(WATER.drop - WATER.joint).toBeGreaterThan(AIR.inset + AIR.main);
    expect(ROOM_INNER.height - WATER.drop - WATER.joint).toBeGreaterThan(Math.max(CLOSET.height + 7, DOOR_HEIGHT));
    expect(WATER.rise - WATER.joint).toBeGreaterThan(AIR.inset + AIR.main);
    expect(WATER.gap).toBeGreaterThan(WATER.joint);
    // O ramal passa por baixo dos fios do teto
    expect(WATER.inset - WATER.pipe).toBeGreaterThan(POWER.inset + POWER.wire);
  });

  it('ninguém bate a cabeça no sprinkler nem na saída de ar: nem na escada do beliche, nem na roda', () => {
    const { ring, height } = WATER.sprinkler;
    for (const modules of [1, 2, 3] as const) {
      for (const bunk of DORMITORY[modules].bunks) {
        const ladder = bunk - Math.sign(bunk) * BUNK.ladder;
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
    { ...filter, wide: filter.leg + 9, deep: filter.radius + 6 },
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
      expect(depth + deep).toBeLessThan(BACK_WALL);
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
    // O cano da casa desce dentro do topo da bomba, longe da mangueira que sai dela, e passa embaixo dos canos do teto
    expect(inlet.x - inlet.radius).toBeGreaterThan(pump.x - pump.halfWidth);
    expect(inlet.x + inlet.radius).toBeLessThan(pump.x);
    expect(inlet.height - inlet.radius).toBeGreaterThan(pump.height);
    expect(inlet.height + inlet.radius).toBeLessThan(ROOM_INNER.height - WATER.drop - WATER.joint);
  });

  it('nenhum objeto encosta em outro', () => {
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
      const round = Math.hypot(a.x - b.x, a.depth - b.depth) - a.wide - b.wide;
      expect(Math.max(round, Math.abs(a.x - b.x) - a.wide - b.wide, Math.abs(a.depth - b.depth) - a.deep - b.deep)).toBeGreaterThan(0);
    }));
  });

  it('as garrafas de reserva cabem entre o cano de uma estação e a bomba da seguinte, junto à parede', () => {
    expect(([1, 2, 3] as const).map((modules) => spareBottlesOf(modules).length)).toEqual([0, 1, 2]);
    for (const modules of [2, 3] as const) for (const x of spareBottlesOf(modules)) for (const led of ledsOf(modules)) {
      expect(Math.abs(x - led - riser.x)).toBeGreaterThan(bottle.radius + WATER.joint + 3);
      expect(Math.abs(x - led - pump.x)).toBeGreaterThan(bottle.radius + pump.halfWidth + 3);
    }
    expect(SPARE_BOTTLE.depth + bottle.radius).toBeLessThan(BACK_WALL);
    // A tampa passa na frente do cano de água do teto
    expect(SPARE_BOTTLE.depth + 13).toBeLessThan(BACK_WALL - WATER.gap - WATER.joint);
  });

  it('a torneira fica presa na frente da garrafa, com o volante solto dela', () => {
    expect(valve.x).toBe(bottle.x);
    expect(valve.front).toBeLessThan(valve.depth);
    expect(valve.depth).toBeLessThan(bottle.depth - bottle.radius);
  });

  it('quem trabalha tem espaço: na frente da bomba e ao lado do volante', () => {
    expect(pump.depth - pump.halfDepth - WATER_POSTS.filter.depth).toBeGreaterThan(15);
    expect(valve.x - valve.radius - WATER_POSTS.valve.x).toBeGreaterThan(10);
    expect(WATER_POSTS.valve.x - WATER_POSTS.filter.x).toBeGreaterThan(60);
  });
});
