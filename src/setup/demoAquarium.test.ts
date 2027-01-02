import { describe, expect, it } from 'vitest';
import type { Activity } from '../sim/types.ts';
import { createDemoAquarium } from './demoAquarium.ts';

describe('aquário que está no ar', () => {
  const layout = createDemoAquarium();
  const roomsOf = (activity: Activity) => layout.rooms.filter((room) => room.activity === activity);

  it.each(['bedroom', 'generate', 'water', 'cook', 'storage', 'clinic', 'lab', 'gym', 'range', 'circuit'] as const)('%s: uma sala de cada tamanho, e nenhuma trancada', (activity) => {
    expect(roomsOf(activity).map(({ modules }) => modules).sort()).toEqual([1, 2, 3]);
    expect(roomsOf(activity).some(({ locked }) => locked)).toBe(false);
  });

  it('há uma só sala de localização, média, aberta e ao alcance de quem chega', () => {
    const [radar, ...others] = roomsOf('radar');
    expect(others).toEqual([]);
    expect([radar!.modules, radar!.locked]).toEqual([2, false]);
    expect(layout.reachable({ x: layout.entrance!.left + 1, floor: layout.entrance!.floor }, { x: radar!.left, floor: radar!.floor })).toBe(true);
  });

  it.each([['factory', 3], ['atelier', 3]] as const)('há uma sala %s, de %i módulo(s) e aberta, e da entrada se chega a ela', (activity, modules) => {
    const [room, ...others] = roomsOf(activity);
    expect(others).toEqual([]);
    expect([room!.modules, room!.locked]).toEqual([modules, false]);
    expect(layout.reachable({ x: layout.entrance!.left + 1, floor: layout.entrance!.floor }, { x: room!.left, floor: room!.floor })).toBe(true);
  });

  it('a sala de cardio existe uma vez em cada tamanho, e todas estão abertas', () => {
    const rooms = roomsOf('cardio');
    expect(rooms.map(({ modules }) => modules).sort()).toEqual([1, 2, 3]);
    expect(rooms.some(({ locked }) => locked)).toBe(false);
  });

  it('da entrada se chega aos três depósitos, aos três ambientes clínicos, aos três laboratórios, às três academias, aos três estandes e às três salas de cardio e de circuito', () => {
    const entrance = { x: layout.entrance!.left + 1, floor: layout.entrance!.floor };
    expect([...roomsOf('storage'), ...roomsOf('clinic'), ...roomsOf('lab'), ...roomsOf('gym'), ...roomsOf('range'), ...roomsOf('cardio'), ...roomsOf('circuit')].every(({ left, floor }) => layout.reachable(entrance, { x: left, floor }))).toBe(true);
  });
});
