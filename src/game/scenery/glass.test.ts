import { describe, expect, it } from 'vitest';
import { createDemoAquarium } from '../../setup/demoAquarium.ts';
import { Layout } from '../../sim/aquarium/layout.ts';
import { BOARD_THICKNESS, CELL_WIDTH, GLASS_THICKNESS } from '../../sim/aquarium/map.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { glassJoints, glassRims, glassWalls, onRoof, raisedGravel } from './glass.ts';
import { DOOR_DEPTH, DOOR_HALF, floorY, GLASS_RECESS, PIPE_DEPTH, PIPE_RADIUS, ROOM_INNER, SIDE_MARGIN } from './rooms.ts';

/** Casas em que há emenda no primeiro andar. */
const cells = (plan: string) => glassJoints(new Layout(readPlan([plan]))).map(({ x }) => x / CELL_WIDTH);

describe('emendas do vidro', () => {
  it('fica no meio de cada elevador', () => {
    expect(cells('s|s')).toEqual([3.5]);
  });

  it('fica na parede entre duas salas, uma vez só', () => {
    expect(cells('si')).toEqual([3]);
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
    const joints = glassJoints(new Layout(readPlan(['s|si', 'si|s'])));
    expect(onRoof(joints).map(({ x, floor }) => [x / CELL_WIDTH, floor])).toEqual([[3.5, -1], [7, -1]]);
  });
});

describe('vidro das paredes', () => {
  it('há um em cada parede, e um só entre duas salas', () => {
    const walls = glassWalls(new Layout(readPlan(['si|s'])));
    expect(walls.map(({ x }) => x / CELL_WIDTH)).toEqual([0, 3, 6, 7, 10]);
  });

  it('nas salas de vidro, a sala vai até o vidro, que tem a mesma grossura das outras (pedido do dono)', () => {
    const layout = new Layout(readPlan(['sv', 'ii']));
    const room = layout.rooms.find(({ activity }) => activity === 'glass')!;
    const corners = glassRims(layout).slice(0, 4).flatMap((part) => part.corners);
    const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
    // Em pé, o vidro tem metade de cada lado da divisa
    expect(Math.min(...xs)).toBeCloseTo(room.left + GLASS_THICKNESS / 2);
    expect(Math.max(...xs)).toBeCloseTo(room.left + room.width - GLASS_THICKNESS / 2);
    // Deitado, fica entre o fim desta sala e o começo da tábua do teto da de baixo
    expect(floorY(1) - ROOM_INNER.height - BOARD_THICKNESS - Math.max(...ys)).toBeCloseTo(GLASS_THICKNESS);
    expect(Math.min(...ys)).toBeCloseTo(floorY(-1) + BOARD_THICKNESS + GLASS_THICKNESS);
  });

  it('só as salas de vidro têm essa beirada', () => {
    expect(glassRims(new Layout(readPlan(['si', 'ii'])))).toEqual([]);
  });

  it('no andar de baixo, o cascalho sobe só embaixo da entrada', () => {
    const layout = createDemoAquarium();
    expect(raisedGravel(layout)).toEqual([{ left: -SIDE_MARGIN, right: layout.entrance!.width }]);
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
