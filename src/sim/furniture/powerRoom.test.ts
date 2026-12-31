import { describe, expect, it } from 'vitest';
import { DOOR_HALF, ROOM_INNER } from '../../game/scenery/rooms.ts';
import { BACK_WALL, CM, DOOR_DEPTH, FREE_DEPTH, MODULE_WIDTH, RED_HEIGHT_CM, WALL_WIDTH } from '../aquarium/map.ts';
import {
  AIR, BATTERY, CHARGER, COIL, COIL_TALL, coilBottom, GEAR_REACH, GEARS, LOOSE_BATTERIES, MOTOR, PINION_HEIGHT, POWER,
  SPARE_GEARS, SPARE_MOTOR_ENDS, SPARE_MOTORS, WHEEL, WHEEL_AXLE, WHEEL_REACH, wheelsOf, WIRE_COILS,
} from './index.ts';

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
        expect(Math.min(Math.abs(x - wheel) - wide, Math.abs(end.x - wheel))).toBeGreaterThan(
          depth - wide < WHEEL.front + WHEEL.width ? Math.max(42, across) : 42,
        );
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
        if (!coil.onGear)
          expect(Math.hypot(coil.x - x, coil.depth - depth)).toBeGreaterThan(GEAR_REACH + COIL.radius + POWER.wire);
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
        const under = WIRE_COILS[modules].filter(
          (coil) => bottom && Math.hypot(coil.x - x, coil.depth - depth) < COIL.radius / 2,
        );
        expect(under.map((coil) => coilBottom(coil) + COIL_TALL)).toEqual(bottom ? [bottom] : []);
        for (const coil of WIRE_COILS[modules])
          if (!under.includes(coil)) expect(gap(coil)).toBeGreaterThan(COIL.radius + POWER.wire);
        for (const gear of SPARE_GEARS[modules]) expect(gap(gear)).toBeGreaterThan(GEAR_REACH);
        for (const battery of LOOSE_BATTERIES[modules]) {
          const reach =
            battery.turn === 'standing'
              ? 0
              : Math.cos(battery.turn) * (BATTERY.length / 2 + 1) + Math.abs(Math.sin(battery.turn)) * BATTERY.radius;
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
