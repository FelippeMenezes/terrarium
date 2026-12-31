import { describe, expect, it } from 'vitest';
import { DOOR_HALF, ROOM_INNER } from '../../game/scenery/rooms.ts';
import { BACK_WALL, DOOR_DEPTH, FREE_DEPTH, MODULE_WIDTH, WALL_WIDTH } from '../aquarium/map.ts';
import { STORAGE, STORAGE_LABELS, WATER, workSpotsOf } from './index.ts';

describe('Depósito', () => {
  const { drawers, tins, pills, steps, hooks, peg, tape } = STORAGE;
  const tinsHalf = 2 * tins.halfWidth + tins.gap / 2;
  /** Cada móvel: meio, meia largura, de que altura a que altura, e até onde vem para a frente. */
  const things = [
    { name: 'gaveteiro', x: drawers.x, half: drawers.halfWidth, low: 0, high: drawers.height, front: BACK_WALL - drawers.deep },
    { name: 'latinhas', x: tins.x, half: tinsHalf, low: 0, high: tins.height, front: BACK_WALL - tins.deep },
    { name: 'porta-comprimidos', x: pills.x, half: pills.halfWidth, low: 0, high: pills.strips * pills.strip, front: BACK_WALL - pills.deep },
    { name: 'escadinha', x: steps.x, half: steps.length / 2, low: 0, high: steps.count * steps.height, front: steps.depth - steps.count * steps.width },
  ];
  /** Embaixo do cano de água do teto. */
  const ceiling = ROOM_INNER.height - WATER.drop - WATER.joint;

  it('tudo cabe na sala menor, fora do caminho das portas e dos Reds', () => {
    for (const { name, x, half, high, front } of things) {
      expect(Math.abs(x) + half, name).toBeLessThan(MODULE_WIDTH / 2 - WALL_WIDTH);
      expect(high, name).toBeLessThan(ceiling);
      expect(front, name).toBeGreaterThan(DOOR_DEPTH + DOOR_HALF);
      expect(front, name).toBeGreaterThan(FREE_DEPTH.storage! + 15);
    }
  });

  it('nenhum móvel encosta no outro, fora a escadinha, que é do gaveteiro', () => {
    const [chest, ...others] = things.filter(({ name }) => name !== 'escadinha');
    [chest!, ...others].forEach((a, i, all) => all.slice(i + 1).forEach((b) => {
      const beside = Math.abs(a.x - b.x) - a.half - b.half;
      const above = Math.max(a.low - b.high, b.low - a.high);
      expect(Math.max(beside, above), `${a.name} e ${b.name}`).toBeGreaterThan(0);
    }));
    expect(steps.depth).toBeLessThan(chest!.front);
  });

  it('os rótulos ficam em cima do móvel deles, sem um cobrir o outro', () => {
    const [clothes, weapons, trinkets] = STORAGE_LABELS;
    expect(clothes!.y - tape / 2).toBeGreaterThan(drawers.height);
    expect(weapons!.y - tape / 2).toBeGreaterThan(tins.height);
    expect(trinkets!.y - tape / 2).toBeGreaterThan(pills.strips * pills.strip);
    expect(trinkets!.y + tape / 2).toBeLessThan(ceiling);
    expect(clothes!.x + clothes!.half).toBeLessThan(weapons!.x - weapons!.half);
    expect(weapons!.x + weapons!.half).toBeLessThan(trinkets!.x - trinkets!.half);
    expect(clothes!.y + tape / 2).toBeLessThan(hooks.y);
  });

  it('cada gancho sai de um furo do painel, e os furos se repetem iguais em cada módulo', () => {
    expect((MODULE_WIDTH / 2 / peg) % 1).toBe(0);
    expect(hooks.first / peg % 1).toBeCloseTo(0);
    expect((hooks.y / peg) % 1).toBeCloseTo(0.5);
    expect(hooks.first + (hooks.count - 1) * 2 * peg).toBeLessThan(pills.x - pills.halfWidth);
  });

  it('é só enfeite: não tem lugar de trabalho', () => {
    expect(workSpotsOf('storage', 3)).toEqual([]);
  });
});
