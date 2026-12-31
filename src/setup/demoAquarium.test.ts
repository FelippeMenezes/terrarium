import { describe, expect, it } from 'vitest';
import type { Activity } from '../sim/types.ts';
import { createDemoAquarium } from './demoAquarium.ts';

describe('aquário que está no ar', () => {
  const layout = createDemoAquarium();
  const roomsOf = (activity: Activity) => layout.rooms.filter((room) => room.activity === activity);

  it.each(['bedroom', 'generate', 'water', 'cook', 'storage', 'clinic', 'lab'] as const)('%s: uma sala de cada tamanho, e nenhuma trancada', (activity) => {
    expect(roomsOf(activity).map(({ modules }) => modules).sort()).toEqual([1, 2, 3]);
    expect(roomsOf(activity).some(({ locked }) => locked)).toBe(false);
  });

  it('da entrada se chega aos três depósitos, aos três ambientes clínicos e aos três laboratórios', () => {
    const entrance = { x: layout.entrance!.left + 1, floor: layout.entrance!.floor };
    expect([...roomsOf('storage'), ...roomsOf('clinic'), ...roomsOf('lab')].every(({ left, floor }) => layout.reachable(entrance, { x: left, floor }))).toBe(true);
  });
});
