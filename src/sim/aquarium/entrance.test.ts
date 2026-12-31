import { describe, expect, it } from 'vitest';
import { createDemoAquarium } from '../../setup/demoAquarium.ts';
import { createRandom } from '../random.ts';
import { addEntrance } from './entrance.ts';
import { Layout, type Placement } from './layout.ts';
import { CELL_WIDTH, CELLS, FLOORS } from './map.ts';
import { randomPlan } from './randomPlan.ts';
import { readPlan } from './readPlan.ts';

/**
 * Os aquários sorteados em que ela cabe. Na maioria não cabe, e a planta é recusada: há um quarto no canto, ou uma sala
 * trancada cortaria o caminho.
 */
const plans = Array.from({ length: 200 }, (_, seed) => randomPlan(createRandom(seed))).filter((plan) => {
  try {
    addEntrance(plan);
    return true;
  } catch {
    return false;
  }
});

describe('sala de entrada', () => {
  it('no aquário do jogo há uma só, grande, no canto de baixo à esquerda', () => {
    const layout = createDemoAquarium();
    const entrances = layout.rooms.filter(({ activity }) => activity === 'entrance');
    expect(entrances).toEqual([layout.entrance]);
    expect(layout.entrance).toMatchObject({ floor: FLOORS - 1, left: 0, modules: 3, locked: false });
  });

  it('à esquerda, a tampa, que não é porta; à direita, uma porta comum, que abre', () => {
    const layout = createDemoAquarium();
    const [left, right] = layout.doors.filter(({ room }) => room === layout.entrance);
    expect([left!.side, left!.leadsTo, left!.locked]).toEqual([0, 'outside', true]);
    expect([right!.side, right!.leadsTo, right!.locked]).toEqual([1, 'elevator', false]);
  });

  it('dela se chega a todas as salas abertas, sem casa vazia nem elevador de um andar só', () => {
    expect(plans.length).toBeGreaterThan(10);
    for (const plan of plans) {
      const layout = new Layout(addEntrance(plan));
      const start = { x: 1, floor: FLOORS - 1 };
      const open = layout.rooms.filter(({ locked }) => !locked);
      expect(open.every(({ left, floor }) => layout.reachable(start, { x: left, floor }))).toBe(true);
      expect(layout.rooms.reduce((sum, { width }) => sum + width / CELL_WIDTH, layout.elevators.length)).toBe(CELLS * FLOORS);
      const floors = new Map<number, number>();
      for (const { shaft } of layout.elevators) floors.set(shaft, (floors.get(shaft) ?? 0) + 1);
      expect(Math.min(...floors.values())).toBeGreaterThanOrEqual(2);
    }
  });

  it('só apaga três módulos vazios: quartos e salas de trabalho continuam', () => {
    const count = (plan: Placement[], kind: string) => plan.filter((piece) => piece.kind === kind).length;
    for (const plan of plans) {
      const after = addEntrance(plan);
      expect(count(after, 'bedroom')).toBe(count(plan, 'bedroom'));
      expect(count(after, 'generate')).toBe(count(plan, 'generate'));
      expect(count(after, 'idle')).toBe(count(plan, 'idle') - 3);
    }
  });

  it('não apaga um quarto que esteja no canto', () => {
    const plan = randomPlan(createRandom(2)).map((piece): Placement => (
      piece.floor === FLOORS - 1 && piece.cell === 0 ? { ...piece, kind: 'bedroom', locked: false } : piece));
    expect(() => addEntrance(plan)).toThrow('não está vazia');
  });

  it.each([['pequena demais', ['nn|i']], ['longe da parede', ['i|nnn']], ['repetida', ['nnn|i', 'nnn|i']]])(
    'uma planta com a entrada %s é recusada', (_, floors) => {
      expect(() => new Layout(readPlan(floors))).toThrow('sala de entrada');
    },
  );
});
