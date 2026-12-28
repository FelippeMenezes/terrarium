import { describe, expect, it } from 'vitest';
import { ELEVATORS } from '../sim/map';
import { ElevatorDoors, type Passenger } from './ElevatorDoors';

const center = ELEVATORS[0]!;
const FLOOR = 3;

/** Um Red no andar 3, a `offset` do meio do elevador, andando 6 unidades por passo. */
function walker(offset: number, direction: 1 | -1, targetFloor = FLOOR): Passenger {
  const x = center + offset;
  return {
    x, floor: FLOOR,
    resident: {
      x, previousX: x - direction * 6, floor: FLOOR, previousFloor: FLOOR,
      targetX: x + direction * 500, targetFloor,
    },
  };
}

function rider(floor: number, targetX: number): Passenger {
  return {
    x: center, floor,
    resident: { x: center, previousX: center, floor, previousFloor: floor - 0.09, targetX, targetFloor: FLOOR },
  };
}

/** Portas do elevador 0 no andar 3, depois de um segundo na mesma situação. */
function doorsWith(...passengers: Passenger[]): [left: number, right: number] {
  const doors = new ElevatorDoors();
  for (let i = 0; i < 20; i++) doors.update(50, passengers);
  return [doors.openness(0, FLOOR, 0), doors.openness(0, FLOOR, 1)];
}

describe('ElevatorDoors', () => {
  it('fica fechada sem ninguém por perto', () => {
    expect(doorsWith(walker(-200, 1))).toEqual([0, 0]);
  });

  it('abre só a porta de quem chega', () => {
    expect(doorsWith(walker(-90, 1))).toEqual([1, 0]);
    expect(doorsWith(walker(90, -1))).toEqual([0, 1]);
  });

  it('abre a porta do outro lado para quem só atravessa', () => {
    expect(doorsWith(walker(0, 1))).toEqual([0, 1]);
  });

  it('não abre a porta do outro lado para quem vai pegar o elevador', () => {
    expect(doorsWith(walker(-15, 1, FLOOR + 2))).toEqual([0, 0]);
  });

  it('não abre para quem passa pelo andar dentro do elevador', () => {
    const passing = rider(FLOOR, center + 500);
    passing.resident.targetFloor = FLOOR + 4;
    expect(doorsWith(passing)).toEqual([0, 0]);
  });

  it('ao chegar ao andar, abre do lado da sala de destino', () => {
    expect(doorsWith(rider(FLOOR - 0.1, center + 500))).toEqual([0, 1]);
    expect(doorsWith(rider(FLOOR - 0.1, center - 500))).toEqual([1, 0]);
  });

  it('fecha depois que todos passam', () => {
    const doors = new ElevatorDoors();
    for (let i = 0; i < 20; i++) doors.update(50, [walker(-60, 1)]);
    expect(doors.openness(0, FLOOR, 0)).toBe(1);
    for (let i = 0; i < 20; i++) doors.update(50, []);
    expect(doors.openness(0, FLOOR, 0)).toBe(0);
  });
});
