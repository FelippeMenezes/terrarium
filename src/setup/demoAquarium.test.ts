import { describe, expect, it } from 'vitest';
import type { Activity } from '../sim/types.ts';
import { createDemoAquarium } from './demoAquarium.ts';

describe('aquário que está no ar', () => {
  const layout = createDemoAquarium();
  const roomsOf = (activity: Activity) => layout.rooms.filter((room) => room.activity === activity);

  it.each(['bedroom', 'generate', 'water', 'cook', 'storage', 'clinic'] as const)('%s: uma sala de cada tamanho, e nenhuma trancada', (activity) => {
    expect(roomsOf(activity).map(({ modules }) => modules).sort()).toEqual([1, 2, 3]);
    expect(roomsOf(activity).some(({ locked }) => locked)).toBe(false);
  });

  it('o laboratório existe só no tamanho pequeno, e não toma o lugar de mais nada', () => {
    expect(roomsOf('lab').map(({ modules, locked }) => ({ modules, locked }))).toEqual([{ modules: 1, locked: false }]);
  });

  it('da entrada se chega aos três depósitos e aos três ambientes clínicos e ao laboratório', () => {
    const entrance = { x: layout.entrance!.left + 1, floor: layout.entrance!.floor };
    expect([...roomsOf('storage'), ...roomsOf('clinic'), ...roomsOf('lab')].every(({ left, floor }) => layout.reachable(entrance, { x: left, floor }))).toBe(true);
  });
});
