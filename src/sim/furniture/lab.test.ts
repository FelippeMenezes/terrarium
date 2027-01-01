import { describe, expect, it } from 'vitest';
import { DOOR_HALF, ROOM_INNER } from '../../game/scenery/rooms.ts';
import { BACK_WALL, CM, DOOR_DEPTH, FREE_DEPTH, MODULE_WIDTH, RED_HEIGHT_CM, WALL_WIDTH } from '../aquarium/map.ts';
import { AIR_OUTLET, EXHAUST, GROWTH_RAY, LAB, LAB_POSTS, middlesOf, type Modules, obstaclesOf, sizesOf, SPRINKLERS, WATER, workSpotsOf } from './index.ts';

describe('Laboratório de tecnologia', () => {
  const { phone, console: panel, quantum } = LAB;
  const half = MODULE_WIDTH / 2 - WALL_WIDTH;
  /** O que fica no chão: meia largura e meia fundura. */
  const things = [
    { name: 'mesa de comando', ...panel, wide: panel.halfWidth, deep: panel.halfLong },
  ];

  it('nos 3 tamanhos, com um lugar para cada tarefa, fora dos objetos', () => {
    expect(sizesOf('lab')).toEqual([1, 2, 3]);
    expect([1, 2, 3].map((modules) => workSpotsOf('lab', modules as Modules).length)).toEqual([3, 6, 9]);
    expect(workSpotsOf('lab', 1).map(({ kind }) => kind)).toEqual(['quantum', 'compute', 'ray']);
    // 12: do meio do corpo de um Red até a frente dele
    for (const [kind, { x, depth }] of Object.entries(LAB_POSTS)) for (const thing of things) {
      const apart = Math.max(Math.abs(x - thing.x) - thing.wide, Math.abs(depth - thing.depth) - thing.deep);
      expect(apart, `${kind} e ${thing.name}`).toBeGreaterThan(12);
    }
  });

  it('tudo o que está no chão cabe na sala, atrás de onde se caminha', () => {
    for (const { name, x, depth, wide, deep } of things) {
      expect(Math.abs(x) + wide, name).toBeLessThan(half);
      expect(depth + deep, name).toBeLessThan(BACK_WALL);
      // 15: metade do corpo de um Red
      expect(depth - deep, name).toBeGreaterThanOrEqual(FREE_DEPTH.lab! + 15);
    }
  });

  it.each([1, 2, 3] as const)('com %i módulo(s), o computador quântico pende longe dos sprinklers e da saída de ar', (modules) => {
    const hanging = [...SPRINKLERS[modules].at, AIR_OUTLET[modules]];
    for (const middle of middlesOf(modules)) for (const x of hanging) {
      // 10: metade do que pende do teto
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

  it('a mesa de comando tem a largura da tela do telão, e os dois tripés cabem embaixo dela, sem se encostar', () => {
    const { tripods } = LAB;
    expect(panel.x).toBe(phone.x);
    // 2,4: a borda preta do celular
    expect(panel.halfWidth).toBeCloseTo(phone.halfWidth - 2.4);
    // As pernas da frente abrem 60 graus para cada lado; 3: metade da largura de uma
    const side = tripods.reach * Math.sin(Math.PI / 3) + 3;
    expect(tripods.apart - side).toBeGreaterThan(0);
    expect(tripods.apart + side).toBeLessThan(panel.halfWidth);
    expect(panel.depth + tripods.reach).toBeLessThan(BACK_WALL);
  });

  it('o computador quântico pende do teto, logo depois da porta da esquerda, e os Reds o contornam pela frente', () => {
    const tip = quantum.top - quantum.coins.length * quantum.gap - quantum.thimble;
    expect(quantum.top).toBeLessThan(ROOM_INNER.height);
    expect(tip).toBeGreaterThan(40);
    expect(quantum.x - quantum.radius).toBeGreaterThan(-half);
    const front = quantum.depth - quantum.radius;
    expect(front).toBeGreaterThan(DOOR_DEPTH + DOOR_HALF);
    expect(front - DOOR_DEPTH - DOOR_HALF).toBeLessThan(8);
    const [obstacle] = obstaclesOf('lab', 1);
    expect(obstacle!.freeDepth).toBeGreaterThan(DOOR_DEPTH);
    expect(front - obstacle!.freeDepth).toBeGreaterThanOrEqual(15);
    expect(obstacle!.halfWidth).toBeGreaterThanOrEqual(quantum.radius + 15);
    expect(quantum.x + quantum.radius).toBeLessThan(phone.x - phone.halfWidth);
    expect([...quantum.coins].sort((a, b) => b - a)).toEqual(quantum.coins);
  });

  it('o raio crescedor pende acima dos Reds, junto do vidro, e aponta para o peito de quem se testa, sem encostar em nada', () => {
    const { ray: { head, tail, radius }, discs } = GROWTH_RAY;
    // Inclinado, ele ocupa menos altura que o raio dele
    const long = Math.hypot(tail.x - head.x, tail.y - head.y, tail.depth - head.depth);
    const tall = radius * Math.sqrt(1 - ((tail.y - head.y) / long) ** 2);
    for (const end of [head, tail]) {
      expect(end.y + tall).toBeLessThan(ROOM_INNER.height);
      // 20: uma folga acima da cabeça de um Red
      expect(end.y - tall).toBeGreaterThan(RED_HEIGHT_CM * CM + 20);
      expect(end.x + radius).toBeLessThan(half - EXHAUST.thick);
      // 10: metade do que pende do teto
      for (const modules of [1, 2, 3] as const) for (const middle of middlesOf(modules)) for (const x of [...SPRINKLERS[modules].at, AIR_OUTLET[modules]]) {
        expect(Math.abs(middle + end.x - x)).toBeGreaterThan(radius + 10);
      }
    }
    expect(tail.depth).toBeLessThan(15);
    // Por onde a mira passa na profundidade do peito de quem se testa: 9 à frente do meio do corpo, a uns 56 do piso
    const post = LAB_POSTS.ray;
    const far = (post.depth - 9 - tail.depth) / (head.depth - tail.depth);
    expect(Math.abs(tail.x + (head.x - tail.x) * far - post.x)).toBeLessThan(3);
    expect(Math.abs(tail.y + (head.y - tail.y) * far - 56)).toBeLessThan(3);
    // Ele fica na frente dos discos, entre as duas colunas
    expect(post.x).toBe((discs.x[0]! + discs.x[1]!) / 2);

    expect(discs.x[0]! - discs.radius).toBeGreaterThan(phone.x + phone.halfWidth);
    expect(discs.x[1]! + discs.radius).toBeLessThan(half);
    expect(discs.x[1]! - discs.x[0]!).toBeGreaterThan(discs.radius * 2);
    expect(discs.y[1]! - discs.y[0]!).toBeGreaterThan(discs.radius * 2);
    expect(discs.y[0]! - discs.radius).toBeGreaterThan(0);
    expect(discs.y[1]! + discs.radius).toBeLessThan(ROOM_INNER.height - WATER.drop - WATER.joint);
  });
});
