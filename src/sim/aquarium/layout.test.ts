import { describe, expect, it } from 'vitest';
import { DOOR_HALF } from '../../game/scenery/rooms.ts';
import { BUNK, bunksOf, type Modules, WHEEL, WHEEL_DEPTH, wheelsOf } from '../furniture/index.ts';
import { Layout } from './layout.ts';
import { CELL_WIDTH, DOOR_DEPTH, MODULE_WIDTH, WALL_WIDTH } from './map.ts';
import { readPlan } from './readPlan.ts';

const layoutOf = (...floors: string[]) => new Layout(readPlan(floors));
const sizes = (layout: Layout) => layout.rooms.map(({ activity, modules }) => `${activity} ${modules}`);

describe('Layout: salas', () => {
  it('funde módulos iguais e vizinhos', () => {
    expect(sizes(layoutOf('ssieee'))).toEqual(['bedroom 2', 'idle 1', 'eat 3']);
  });

  it('uma sala tem no máximo três módulos', () => {
    expect(sizes(layoutOf('eeee'))).toEqual(['eat 3', 'eat 1']);
  });

  it('sala trancada não se funde com a aberta', () => {
    expect(layoutOf('iixx').rooms.map(({ modules, locked }) => [modules, locked])).toEqual([[2, false], [2, true]]);
  });

  it('elevador, espaço vazio e andar diferente separam as salas', () => {
    expect(sizes(layoutOf('s|s.s', 's'))).toEqual(['bedroom 1', 'bedroom 1', 'bedroom 1', 'bedroom 1']);
  });

  it('a ordem em que as peças foram construídas não importa', () => {
    const plan = readPlan(['ssi|ee']);
    expect(new Layout([...plan].reverse())).toEqual(new Layout(plan));
  });

  it('a sala de localização só existe com dois módulos, e é uma por aquário', () => {
    expect(sizes(layoutOf('rri', 'iii'))).toEqual(['radar 2', 'idle 1', 'idle 3']);
    expect(() => layoutOf('r|i')).toThrow('não existe com 1');
    expect(() => layoutOf('rrr')).toThrow('não existe com 3');
    expect(() => layoutOf('rr', 'rr')).toThrow('Só pode haver uma');
  });

  it.each([['f', 'factory'], ['a', 'atelier']])('a fábrica de armas e o ateliê só existem com três módulos (%s)', (letter, activity) => {
    expect(sizes(layoutOf(letter.repeat(3)))).toEqual([`${activity} 3`]);
    expect(() => layoutOf(`${letter}|i`)).toThrow('não existe com 1');
    expect(() => layoutOf(letter.repeat(2))).toThrow('não existe com 2');
  });

  it('recusa peças sobrepostas ou fora do aquário', () => {
    expect(() => new Layout([
      { kind: 'eat', floor: 0, cell: 0 }, { kind: 'elevator', floor: 0, cell: 2 },
    ])).toThrow('Duas peças');
    expect(() => new Layout([{ kind: 'eat', floor: 0, cell: 27 }])).toThrow('fora do aquário');
  });
});

describe('Layout: vão de vidro', () => {
  it('se funde sem limite, sem nenhuma divisória no meio', () => {
    const layout = layoutOf('vvvvv');
    expect(layout.rooms.map(({ left, width }) => [left, width / CELL_WIDTH])).toEqual([[0, 15]]);
    expect(layout.doors).toHaveLength(2);
  });

  it('também ocupa uma casa só, no lugar de um elevador, e se junta aos vizinhos', () => {
    const layout = new Layout([
      { kind: 'glass', floor: 0, cell: 0 }, { kind: 'glass', floor: 0, cell: 3, narrow: true }, { kind: 'glass', floor: 0, cell: 4 },
    ]);
    expect(layout.rooms.map(({ width }) => width / CELL_WIDTH)).toEqual([7]);
    expect(() => new Layout([{ kind: 'idle', floor: 0, cell: 0, narrow: true }])).toThrow('Só o vidro');
  });

  it('está sempre trancado e não serve de passagem (regra do dono)', () => {
    const layout = layoutOf('ivi');
    expect(layout.rooms.map(({ locked }) => locked)).toEqual([false, true, false]);
    expect(layout.doors.every(({ locked }) => locked)).toBe(true);
    expect(layout.reachable({ x: 1, floor: 0 }, { x: layout.rooms[2]!.left + 1, floor: 0 })).toBe(false);
  });
});

describe('Layout: portas', () => {
  it('cada sala tem uma porta de cada lado, trancada quando não há vizinho', () => {
    const { doors } = layoutOf('ss|ie');
    expect(doors.map(({ leadsTo }) => leadsTo)).toEqual([null, 'elevator', 'elevator', 'room', 'room', null]);
  });

  it('as portas de uma sala trancada não abrem, nem as das vizinhas que dão para ela', () => {
    const { doors } = layoutOf('i|xs|i');
    expect(doors.map(({ locked }) => locked)).toEqual([true, false, true, true, true, false, false, true]);
  });

  it('o elevador sabe quais são as suas portas', () => {
    const { doors, elevators: [elevator] } = layoutOf('s|i');
    const [left, right] = elevator!.doors.map((index) => doors[index!]!);
    expect([left!.room.activity, right!.room.activity]).toEqual(['bedroom', 'idle']);
    expect(left!.x).toBeLessThan(elevator!.x);
    expect(right!.x).toBeGreaterThan(elevator!.x);
  });
});

describe('Layout: caminhos', () => {
  const MIDDLE = MODULE_WIDTH / 2;
  const shaftAt = (modules: number, before = 0) => modules * MODULE_WIDTH + (before + 0.5) * CELL_WIDTH;

  it('salas vizinhas se ligam sem elevador', () => {
    expect(layoutOf('si').route({ x: MIDDLE, floor: 0 }, { x: MODULE_WIDTH + MIDDLE, floor: 0 })).toEqual([]);
  });

  it('escolhe o elevador que dá o menor caminho', () => {
    const layout = layoutOf('s|i|e', 's|i|e');
    const last = 2 * MODULE_WIDTH + 2 * CELL_WIDTH + MIDDLE;
    expect(layout.route({ x: MIDDLE, floor: 0 }, { x: MIDDLE, floor: 1 })).toEqual([{ x: shaftAt(1), floor: 1 }]);
    expect(layout.route({ x: last, floor: 0 }, { x: last, floor: 1 })).toEqual([{ x: shaftAt(2, 1), floor: 1 }]);
  });

  it('uma subida de vários andares é uma viagem só', () => {
    const layout = layoutOf('s|', 's|', 's|', 's|');
    expect(layout.route({ x: MIDDLE, floor: 3 }, { x: MIDDLE, floor: 0 })).toEqual([{ x: shaftAt(1), floor: 0 }]);
  });

  it('faz baldeação quando os elevadores não chegam a todos os andares', () => {
    const layout = layoutOf('s|', 's|i|', '....i|');
    expect(layout.route({ x: MIDDLE, floor: 0 }, { x: shaftAt(1, 1), floor: 2 })).toEqual([
      { x: shaftAt(1), floor: 1 }, { x: shaftAt(2, 1), floor: 2 },
    ]);
  });

  it('uma sala trancada não é destino nem passagem', () => {
    const at = (modules: number, floor = 0) => ({ x: modules * MODULE_WIDTH + MIDDLE, floor });
    const layout = layoutOf('sxi');
    expect(layout.route(at(0), at(1))).toBeNull();
    expect(layout.route(at(0), at(2))).toBeNull();
    // Com um elevador de cada lado, a volta é pelo outro andar
    const around = layoutOf('s|x|i', 's|i|i');
    const end = { x: 2 * MODULE_WIDTH + 2 * CELL_WIDTH + MIDDLE, floor: 0 };
    expect(around.route(at(0), end)).toEqual([{ x: shaftAt(1), floor: 1 }, { x: shaftAt(2, 1), floor: 0 }]);
  });

  it('não há caminho até uma sala sem ligação', () => {
    const layout = layoutOf('s.i', 's');
    expect(layout.route({ x: MIDDLE, floor: 0 }, { x: MIDDLE, floor: 1 })).toBeNull();
    expect(layout.reachable({ x: MIDDLE, floor: 0 }, { x: MODULE_WIDTH + CELL_WIDTH + 9, floor: 0 })).toBe(false);
  });
});

describe('Layout: por onde se anda', () => {
  it.each([1, 2, 3] as Modules[])('em salas de %i módulo(s), sempre há passagem de porta a porta', (modules) => {
    for (const letter of 'siegdl') {
      const layout = layoutOf(letter.repeat(modules));
      const { width } = layout.rooms[0]!;
      for (let x = 0; x < width; x++) {
        const [nearest, deepest] = layout.depthRange(x, 0);
        expect(nearest).toBeLessThanOrEqual(deepest);
      }
      expect(layout.depthRange(WALL_WIDTH - 2, 0)).toEqual([DOOR_DEPTH, DOOR_DEPTH]);
      // Enquanto o corpo ainda está no vão, ninguém encosta no batente
      const [nearest, deepest] = layout.depthRange(WALL_WIDTH + 10, 0);
      expect(Math.max(DOOR_DEPTH - nearest, deepest - DOOR_DEPTH) + 19).toBeLessThan(DOOR_HALF);
    }
  });

  it('há caminho até dentro de toda roda, e só na linha do eixo dela', () => {
    for (const modules of [1, 2, 3] as const) {
      const layout = layoutOf('g'.repeat(modules));
      for (const x of wheelsOf(modules)) {
        const at = (modules * MODULE_WIDTH) / 2 + x;
        expect(layout.depthRange(at, 0)[1]).toBe(WHEEL_DEPTH);
        expect(layout.depthRange(at + 5, 0)[1]).toBeLessThan(WHEEL.front);
      }
    }
  });

  it('há caminho até diante de todo beliche', () => {
    for (const modules of [1, 2, 3] as const) {
      const layout = layoutOf('s'.repeat(modules));
      for (const x of bunksOf(modules)) {
        expect(layout.depthRange((modules * MODULE_WIDTH) / 2 + x, 0)[1]).toBe(BUNK.standing);
      }
    }
  });
});
