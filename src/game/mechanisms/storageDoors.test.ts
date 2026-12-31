import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { someone } from '../../sim/world/testHelpers.ts';
import { SEARCH_SECONDS } from '../../sim/world/settings.ts';
import { World } from '../../sim/world/World.ts';
import { ResidentMotion } from '../residents/ResidentMotion.ts';
import { moveStorage, storageUnitsOf } from './storageDoors.ts';

describe('móveis do depósito', () => {
  it('cada um abre quando o Red chega e está fechado quando ele sai, só no módulo dele', () => {
    const layout = new Layout(readPlan(['i|dd']));
    const world = new World(3, layout);
    const units = storageUnitsOf(layout);
    expect(units).toHaveLength(2);
    const resident = world.add(someone)!;
    const room = layout.rooms.find(({ activity }) => activity === 'storage')!;
    world.send(resident.id, room.left + 200, 0);
    const motion = new ResidentMotion(resident, layout);
    const area = { left: -1e6, right: 1e6, top: -1e6, bottom: 1e6 } as Parameters<ResidentMotion['update']>[3];
    const widest = { drawer: 0, tin: 0, pills: 0 };
    for (let i = 0; i < 1500; i++) {
      world.step();
      for (const progress of [0, 0.5]) {
        motion.update(progress, 50, i * 100, area, (x, floor) => ({ x, y: floor, scale: 1 }));
        // A pose de quem acabou de chegar não pode começar antes do começo
        if (resident.spot && resident.spot !== 'desk' && resident.state === 'doing') expect(motion.cycle).toBeGreaterThanOrEqual(0);
        moveStorage(units, world.residents, 50, SEARCH_SECONDS);
      }
      for (const task of ['drawer', 'tin', 'pills'] as const) {
        widest[task] = Math.max(widest[task], units[0]!.open[task]);
        expect(units[1]!.open[task]).toBe(0);
        if (resident.spot !== task) expect(units[0]!.open[task]).toBeLessThan(0.2);
      }
    }
    for (const open of Object.values(widest)) expect(open).toBeGreaterThan(0.9);
  });

  it('quem é chamado no meio larga o móvel, que se fecha sozinho', () => {
    const units = storageUnitsOf(new Layout(readPlan(['i|d'])));
    units[0]!.open.tin = 1;
    for (let i = 0; i < 60; i++) moveStorage(units, [], 16, SEARCH_SECONDS);
    expect(units[0]!.open.tin).toBe(0);
  });
});
