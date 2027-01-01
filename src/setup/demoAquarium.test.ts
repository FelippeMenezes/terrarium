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

  it('há uma só sala de localização, média, aberta e ao alcance de quem chega', () => {
    const [radar, ...others] = roomsOf('radar');
    expect(others).toEqual([]);
    expect([radar!.modules, radar!.locked]).toEqual([2, false]);
    expect(layout.reachable({ x: layout.entrance!.left + 1, floor: layout.entrance!.floor }, { x: radar!.left, floor: radar!.floor })).toBe(true);
  });

  it('há uma fábrica de armas, grande e aberta, e da entrada se chega a ela', () => {
    const [factory, ...others] = roomsOf('factory');
    expect(others).toEqual([]);
    expect([factory!.modules, factory!.locked]).toEqual([3, false]);
    expect(layout.reachable({ x: layout.entrance!.left + 1, floor: layout.entrance!.floor }, { x: factory!.left, floor: factory!.floor })).toBe(true);
  });

  it('da entrada se chega aos três depósitos, aos três ambientes clínicos e aos três laboratórios', () => {
    const entrance = { x: layout.entrance!.left + 1, floor: layout.entrance!.floor };
    expect([...roomsOf('storage'), ...roomsOf('clinic'), ...roomsOf('lab')].every(({ left, floor }) => layout.reachable(entrance, { x: left, floor }))).toBe(true);
  });
});
