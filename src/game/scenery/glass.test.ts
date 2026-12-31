import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { CELL_WIDTH, GLASS_THICKNESS } from '../../sim/aquarium/map.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { glassDecks, glassJoints, glassWalls, onRoof } from './glass.ts';
import { DOOR_DEPTH, DOOR_HALF, GLASS_RECESS, PIPE_DEPTH, PIPE_RADIUS } from './rooms.ts';

/** Casas em que há emenda no primeiro andar. */
const cells = (plan: string) => glassJoints(new Layout(readPlan([plan]))).map(({ x }) => x / CELL_WIDTH);

describe('emendas do vidro', () => {
  it('fica no meio de cada elevador', () => {
    expect(cells('s|s')).toEqual([3.5]);
  });

  it('fica na parede entre duas salas, uma vez só', () => {
    expect(cells('sp')).toEqual([3]);
    // O quarto módulo igual já é outra sala.
    expect(cells('ssss')).toEqual([9]);
  });

  it('não aparece dentro de uma sala fundida, nem ao lado de uma casa vazia', () => {
    expect(cells('sss')).toEqual([]);
    expect(cells('s.s')).toEqual([]);
  });
});

describe('vidro em cima do aquário', () => {
  it('repete as emendas do primeiro andar, e só dele', () => {
    const joints = glassJoints(new Layout(readPlan(['s|sp', 'sp|s'])));
    expect(onRoof(joints).map(({ x, floor }) => [x / CELL_WIDTH, floor])).toEqual([[3.5, -1], [7, -1]]);
  });
});

describe('vidro das paredes', () => {
  it('há um em cada parede, e um só entre duas salas', () => {
    const walls = glassWalls(new Layout(readPlan(['sp|s'])));
    expect(walls.map(({ x }) => x / CELL_WIDTH)).toEqual([0, 3, 6, 7, 10]);
  });

  it('toma o lugar da tábua só do lado das salas de vidro', () => {
    const walls = glassWalls(new Layout(readPlan(['vs|v'])));
    expect(walls.map(({ bare }) => bare)).toEqual([[false, true], [true, false], [false, false], [false, true], [true, false]]);
    // A última sala encosta na ponta do aquário, e além dela não há nada
    const edge = glassWalls(new Layout(readPlan(['iiii|iiii|v'])));
    expect(edge.at(-1)!.bare).toEqual([true, false]);
  });

  it('só as salas de vidro têm piso e teto de vidro', () => {
    expect(glassDecks(new Layout(readPlan(['sv', 'ii']))).map(({ floor, at }) => [floor, at])).toEqual([
      [0, 'floor'],
      [0, 'ceiling'],
    ]);
  });

  it('cabe ao lado do cano do elevador, com a luva dele', () => {
    expect((CELL_WIDTH - GLASS_THICKNESS) / 2).toBeGreaterThan(PIPE_RADIUS + 2.6);
  });

  it('a porta fica rente ao vidro, e o cano do elevador, com a luva, não passa da frente do aquário', () => {
    expect(DOOR_DEPTH - DOOR_HALF).toBe(10);
    expect(PIPE_DEPTH - PIPE_RADIUS - 2.6).toBeGreaterThan(0);
    // A abertura do cano continua diante da porta
    expect(PIPE_DEPTH - DOOR_DEPTH).toBeLessThan(GLASS_RECESS * 2);
  });
});
