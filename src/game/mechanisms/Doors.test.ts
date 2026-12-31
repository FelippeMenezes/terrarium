import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { CELL_WIDTH, MODULE_WIDTH, WALL_WIDTH } from '../../sim/aquarium/map.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { Doors, type Passenger } from './Doors.ts';

// Todos os andares: sala, elevador, sala e, encostada nela, outra sala.
const layout = new Layout(readPlan(Array.from({ length: 8 }, () => 's|pe')));
const FLOOR = 3;
const elevator = layout.elevators.find(({ floor }) => floor === FLOOR)!;
const center = elevator.x;

/** Um Red no andar 3, a `offset` do meio do elevador, andando 6 unidades por passo. */
function walker(offset: number, direction: 1 | -1, exitFloor = FLOOR): Passenger {
  const x = center + offset;
  return {
    x, floor: FLOOR,
    resident: {
      x, previousX: x - direction * 6, floor: FLOOR, previousFloor: FLOOR,
      targetX: x + direction * 500, route: exitFloor === FLOOR ? [] : [{ x: center, floor: exitFloor }],
    },
  };
}

function rider(floor: number, targetX: number, exitFloor = FLOOR): Passenger {
  return {
    x: center, floor,
    resident: {
      x: center, previousX: center, floor, previousFloor: floor - 0.09, targetX,
      route: [{ x: center, floor: exitFloor }],
    },
  };
}

/** Portas do elevador no andar 3, depois de um segundo na mesma situação. */
function doorsWith(...passengers: Passenger[]): number[] {
  const doors = new Doors(layout);
  for (let i = 0; i < 20; i++) doors.update(50, passengers);
  return elevator.doors.map((door) => doors.openness(door));
}

describe('Doors', () => {
  it('fica fechada sem ninguém por perto', () => {
    expect(doorsWith(walker(-200, 1))).toEqual([0, 0]);
  });

  it('abre só a porta de quem chega', () => {
    expect(doorsWith(walker(-110, 1))).toEqual([1, 0]);
    expect(doorsWith(walker(110, -1))).toEqual([0, 1]);
  });

  it('abre a porta do outro lado para quem só atravessa', () => {
    expect(doorsWith(walker(10, 1))).toEqual([0, 1]);
  });

  it('não abre a porta do outro lado para quem vai pegar o elevador', () => {
    expect(doorsWith(walker(-15, 1, FLOOR + 2))).toEqual([0, 0]);
  });

  it('não abre para quem passa pelo andar dentro do elevador', () => {
    expect(doorsWith(rider(FLOOR, center + 500, FLOOR + 4))).toEqual([0, 0]);
  });

  it('ao chegar ao andar, abre do lado da sala de destino', () => {
    expect(doorsWith(rider(FLOOR - 0.1, center + 500))).toEqual([0, 1]);
    expect(doorsWith(rider(FLOOR - 0.1, center - 500))).toEqual([1, 0]);
  });

  it('entre duas salas vizinhas, abre as duas portas da passagem', () => {
    const doors = new Doors(layout);
    const passage = layout.elevators[0]!.x + CELL_WIDTH / 2 + MODULE_WIDTH;
    for (let i = 0; i < 20; i++) doors.update(50, [walker(passage - center - 30, 1)]);
    const open = layout.doors.filter((_, i) => doors.openness(i) === 1);
    expect(open.map(({ x, floor }) => [x, floor])).toEqual([
      [passage - WALL_WIDTH / 2, FLOOR],
      [passage + WALL_WIDTH / 2, FLOOR],
    ]);
  });

  it('a porta trancada não abre', () => {
    const doors = new Doors(layout);
    for (let i = 0; i < 20; i++) doors.update(50, [walker(40 - center, -1)]);
    expect(layout.doors.some((_, i) => doors.openness(i) > 0)).toBe(false);
  });

  it('fecha depois que todos passam', () => {
    const doors = new Doors(layout);
    for (let i = 0; i < 20; i++) doors.update(50, [walker(-80, 1)]);
    expect(doors.openness(elevator.doors[0])).toBe(1);
    for (let i = 0; i < 20; i++) doors.update(50, []);
    expect(doors.openness(elevator.doors[0])).toBe(0);
  });
});
