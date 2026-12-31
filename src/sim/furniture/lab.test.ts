import { describe, expect, it } from 'vitest';
import { DOOR_HALF, ROOM_INNER } from '../../game/scenery/rooms.ts';
import { BACK_WALL, CM, DOOR_DEPTH, FREE_DEPTH, MODULE_WIDTH, RED_HEIGHT_CM, WALL_WIDTH } from '../aquarium/map.ts';
import { AIR_OUTLET, LAB, middlesOf, type Modules, obstaclesOf, sizesOf, SPRINKLERS, WATER, workSpotsOf } from './index.ts';

describe('Laboratório de tecnologia', () => {
  const { phone, console: panel, quantum, printer, drone, robot } = LAB;
  const half = MODULE_WIDTH / 2 - WALL_WIDTH;
  /** O que fica no chão: meia largura e meia fundura. */
  const things = [
    { name: 'mesa de comando', ...panel, wide: panel.halfWidth, deep: panel.halfLong },
    { name: 'impressora', ...printer, wide: printer.halfWidth, deep: printer.halfDepth },
    { name: 'drone', ...drone, wide: drone.pad, deep: drone.pad },
    { name: 'robô', x: robot.x + (robot.front - robot.back) / 2, depth: robot.depth, wide: (robot.front + robot.back) / 2, deep: robot.halfWidth },
  ];

  it('nos 3 tamanhos, com um lugar para cada tarefa, fora dos objetos', () => {
    expect(sizesOf('lab')).toEqual([1, 2, 3]);
    expect([1, 2, 3].map((modules) => workSpotsOf('lab', modules as Modules).length)).toEqual([3, 6, 9]);
    const spots = workSpotsOf('lab', 1);
    expect(spots.map(({ kind }) => kind)).toEqual(['spar', 'compute', 'fly']);
    // 12: do meio do corpo de um Red até a frente dele
    for (const { kind, x, depth } of spots) for (const thing of things) {
      const apart = Math.max(Math.abs(x - thing.x) - thing.wide, Math.abs(depth - thing.depth) - thing.deep);
      expect(apart, `${kind} e ${thing.name}`).toBeGreaterThan(12);
    }
  });

  it('tudo cabe na sala e, menos o robô e o drone, atrás de onde se caminha', () => {
    for (const { name, x, depth, wide, deep } of things) {
      expect(Math.abs(x) + wide, name).toBeLessThan(half);
      expect(depth + deep, name).toBeLessThan(BACK_WALL);
      // 15: metade do corpo de um Red
      if (name !== 'drone' && name !== 'robô') expect(depth - deep, name).toBeGreaterThanOrEqual(FREE_DEPTH.lab! + 15);
    }
  });

  it('o drone fica no canto da parede direita com a porta, sem fechá-la, e os Reds o contornam pela frente', () => {
    const front = drone.depth - drone.pad;
    expect(half - drone.x - drone.pad).toBeLessThan(3);
    expect(front).toBeGreaterThan(DOOR_DEPTH + DOOR_HALF);
    expect(front - DOOR_DEPTH - DOOR_HALF).toBeLessThan(8);
    const [, obstacle] = obstaclesOf('lab', 1);
    expect(obstacle!.freeDepth).toBeGreaterThan(DOOR_DEPTH);
    expect(front - obstacle!.freeDepth).toBeGreaterThanOrEqual(15);
  });

  it.each([1, 2, 3] as const)('com %i módulo(s), o drone sobe longe dos sprinklers e da saída de ar, e o computador quântico também', (modules) => {
    const hanging = [...SPRINKLERS[modules].at, AIR_OUTLET[modules]];
    for (const middle of middlesOf(modules)) for (const x of hanging) {
      // 25: do meio do drone à ponta das hélices; 10: metade do que pende do teto
      expect(Math.abs(middle + drone.x - x)).toBeGreaterThan(25 + 10);
      expect(Math.abs(middle + quantum.x - x)).toBeGreaterThan(quantum.radius + 10);
    }
  });

  it('nenhum objeto do chão encosta em outro', () => {
    things.forEach((a, i) => things.slice(i + 1).forEach((b) => {
      const apart = Math.max(Math.abs(a.x - b.x) - a.wide - b.wide, Math.abs(a.depth - b.depth) - a.deep - b.deep);
      expect(apart, `${a.name} e ${b.name}`).toBeGreaterThan(0);
    }));
  });

  it('o telão fica abaixo do cano de água e acima da mesa de comando', () => {
    expect(phone.y + phone.halfTall).toBeLessThan(ROOM_INNER.height - WATER.drop - WATER.joint);
    expect(phone.y - phone.halfTall).toBeGreaterThan(panel.height + Math.sin(panel.tilt) * panel.halfLong);
  });

  it('o computador quântico pende do teto, no canto esquerdo, sem encostar na parede, nos canos, no robô nem no telão', () => {
    const tip = quantum.top - quantum.coins.length * quantum.gap - quantum.thimble;
    expect(quantum.top).toBeLessThan(ROOM_INNER.height);
    expect(tip).toBeGreaterThan(40);
    expect(quantum.x - quantum.radius).toBeGreaterThan(-half);
    expect(quantum.depth + quantum.radius).toBeLessThan(BACK_WALL - WATER.gap - WATER.joint);
    expect(quantum.depth - quantum.radius).toBeGreaterThan(robot.depth + robot.halfWidth);
    expect(quantum.x + quantum.radius).toBeLessThan(phone.x - phone.halfWidth);
    expect([...quantum.coins].sort((a, b) => b - a)).toEqual(quantum.coins);
  });

  it('o robô, da altura de um Red, fica de costas para a parede esquerda, a um passo dela e logo depois da porta, e os Reds passam pela frente dele', () => {
    expect(robot.height).toBe(RED_HEIGHT_CM * CM);
    const front = robot.depth - robot.halfWidth;
    expect((robot.x - robot.back + half) / CM).toBeCloseTo(3.5, 0);
    expect(front).toBeGreaterThan(DOOR_DEPTH + DOOR_HALF);
    expect(front - DOOR_DEPTH - DOOR_HALF).toBeLessThan(8);
    const [obstacle] = obstaclesOf('lab', 1);
    expect(obstacle!.freeDepth).toBeGreaterThan(DOOR_DEPTH);
    expect(front - obstacle!.freeDepth).toBeGreaterThanOrEqual(15);
    expect(obstacle!.x + obstacle!.halfWidth).toBeGreaterThanOrEqual(robot.x + robot.front + 15);
  });
});
