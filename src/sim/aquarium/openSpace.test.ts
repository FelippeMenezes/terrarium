import { describe, expect, it } from 'vitest';
import { createDemoAquarium } from '../../setup/demoAquarium.ts';
import { createRandom } from '../random.ts';
import { Layout, type Placement } from './layout.ts';
import { CELL_WIDTH, CELLS } from './map.ts';
import { clearLockedRooms, removeIdleElevators } from './openSpace.ts';
import { allConnected, randomPlan } from './randomPlan.ts';
import { readPlan } from './readPlan.ts';

const shaftCells = (plan: Placement[]) => plan.filter(({ kind }) => kind === 'elevator').map(({ floor, cell }) => [floor, cell]);

describe('salas trancadas', () => {
  it('fica uma de cada tamanho, em andares diferentes, e as outras viram vidro', () => {
    const plan = clearLockedRooms(readPlan(['x|xx|i', 'x|xxx|i', 'xx|x|i', 'xxx|i']));
    const { rooms } = new Layout(plan);
    const dark = rooms.filter(({ activity, locked }) => locked && activity === 'idle');
    expect(dark.map(({ floor, modules }) => [floor, modules])).toEqual([[0, 1], [1, 3], [2, 2]]);
    expect(rooms.filter(({ activity, locked }) => activity === 'idle' && !locked)).toHaveLength(4);
  });
});

describe('elevadores sem uso', () => {
  it('sai o poço que só leva a lugares a que já se chega por outro', () => {
    const plan = removeIdleElevators(readPlan(['i|i|i', 'iiiiiii']).filter(({ cell, kind }) => kind === 'elevator' || cell < 27));
    expect(shaftCells(plan).length).toBeLessThanOrEqual(4);
  });

  it('sai a ponta que só dá para vidro, e fica a que passa por ele até uma sala', () => {
    const plan = removeIdleElevators(readPlan(['v|v', 'i|v', 'v|v', 'i|v', 'v|v']));
    expect(shaftCells(plan)).toEqual([[1, 3], [2, 3], [3, 3]]);
    expect(new Layout(plan).rooms.filter(({ floor }) => floor === 0).map(({ width }) => width / CELL_WIDTH)).toEqual([7]);
  });

  it('em qualquer aquário sorteado, ninguém fica sem caminho, e nenhum trecho das pontas sobra', () => {
    for (let seed = 0; seed < 25; seed++) {
      const plan = removeIdleElevators(clearLockedRooms(randomPlan(createRandom(seed))));
      expect(allConnected(new Layout(plan))).toBe(true);
      expect(removeIdleElevators(plan)).toEqual(plan);
    }
  });
});

describe('no aquário do jogo', () => {
  const layout = createDemoAquarium();

  it('há uma sala trancada e apagada de cada tamanho', () => {
    const dark = layout.rooms.filter(({ activity, locked }) => locked && activity !== 'glass');
    expect(dark.map(({ activity, modules }) => `${activity} ${modules}`).sort()).toEqual(['idle 1', 'idle 2', 'idle 3']);
  });

  it('o último andar é um vão só, de ponta a ponta', () => {
    const top = layout.rooms.filter(({ floor }) => floor === 0);
    expect(top.map(({ activity, width }) => [activity, width / CELL_WIDTH])).toEqual([['glass', CELLS]]);
  });

  it('de vidro, os Reds só usam a entrada', () => {
    expect(layout.entrance!.locked).toBe(false);
    expect(layout.rooms.filter(({ activity }) => activity === 'glass').every(({ locked }) => locked)).toBe(true);
  });
});
