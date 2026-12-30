import { describe, expect, it } from 'vitest';
import { FOOD_IDS, FOOD_SIZE } from '../sim/food';
import { KITCHEN, KITCHEN_POSTS } from '../sim/furniture';
import { Layout, readPlan } from '../sim/layout';
import { WALL_WIDTH } from '../sim/map';
import { FRIDGE_SECONDS } from '../sim/World';
import { CHARACTER_SCALE } from './characters';
import { cooksAt, DOOR_OUTSIDE, DOOR_NAME, doorOpening, doorPoint, foodColor, FRIDGE_DOOR, fridgesOf, PAN_SECONDS, plateOutline, stovesOf, swingFridges } from './Kitchen';
import { FIGURE_IDS, PAN_GRAB, PAN_GRIP, panAt, servedAt, solve, SPATULA, WORK_YAW } from './poses';

const layout = new Layout(readPlan(['i|c']));
const { stove, pan } = KITCHEN;
const [middle] = layout.rooms.filter(({ activity }) => activity === 'cook').map(({ left, width }) => left + width / 2);
const visitor = (remaining: number) => (
  { spot: 'fridge', state: 'doing', targetX: middle! + KITCHEN_POSTS.fridge.x, targetFloor: 0, remaining }) as const;

describe('porta da geladeira', () => {
  it('abre quando alguém pega comida e fecha antes de ele sair', () => {
    const fridges = fridgesOf(layout);
    expect(fridges).toHaveLength(1);
    expect(swingFridges(fridges, [], 16, FRIDGE_SECONDS)).toBe(false);
    let widest = 0;
    for (let at = 0; at < FRIDGE_SECONDS; at += 0.016) {
      swingFridges(fridges, [visitor(FRIDGE_SECONDS - at)], 16, FRIDGE_SECONDS);
      widest = Math.max(widest, fridges[0]!.angle);
    }
    expect(widest).toBeGreaterThan(1.3);
    expect(fridges[0]!.angle).toBeLessThan(0.15);
    for (let i = 0; i < 60; i++) swingFridges(fridges, [], 16, FRIDGE_SECONDS);
    expect(fridges[0]!.angle).toBe(0);
  });

  it('não atravessa a parede lateral nem bate em quem a abre', () => {
    const [door] = fridgesOf(layout);
    const wall = middle! - (layout.rooms[1]!.width / 2 - WALL_WIDTH);
    const handle = Math.max(...DOOR_OUTSIDE.map(({ out }) => out[1]));
    for (let t = 0; t <= 1; t += 0.02) {
      const angle = 1.45 * doorOpening(t);
      const tip = doorPoint({ x: door!.x, angle }, FRIDGE_DOOR.width, handle);
      expect(tip.x).toBeGreaterThan(wall);
      const red = { x: middle! + KITCHEN_POSTS.fridge.x, depth: KITCHEN_POSTS.fridge.depth };
      const edge = doorPoint({ x: door!.x, angle }, FRIDGE_DOOR.width, 0);
      expect(Math.hypot(edge.x - red.x, edge.depth - red.depth)).toBeGreaterThan(10);
    }
  });
});

describe('frigideira', () => {
  type Point = [number, number, number];
  /** Um ponto da frigideira, em unidades do Red, a partir dos pés de quem cozinha. */
  const onPan = ({ at, turn }: ReturnType<typeof panAt>, point: Point) => (
    at.map((v, i) => v + turn[i]!.reduce((sum, k, axis) => sum + k * point[axis]!, 0)) as Point);
  /** O mesmo ponto no módulo. */
  const inModule = ([aside, up, ahead]: Point) => {
    const [cos, sin] = [Math.cos(WORK_YAW.cook), Math.sin(WORK_YAW.cook)];
    return {
      x: KITCHEN_POSTS.stove.x + (aside * cos + ahead * sin) * CHARACTER_SCALE,
      depth: KITCHEN_POSTS.stove.depth + (aside * sin - ahead * cos) * CHARACTER_SCALE,
      height: up * CHARACTER_SCALE,
    };
  };

  it('guardada, fica em pé no chão, na frente da sanduicheira', () => {
    const middleOf = inModule(panAt(0).at);
    expect(middleOf.x).toBeCloseTo(pan.x, 5);
    expect(middleOf.depth).toBeCloseTo(pan.depth, 5);
    expect(middleOf.height).toBeCloseTo(pan.radius, 5);
    expect(pan.depth).toBeLessThanOrEqual(stove.front - stove.handle);
  });

  it('na hora de cozinhar, cabe inteira em cima da chapa', () => {
    const { x, depth, height } = inModule(panAt(1).at);
    expect(Math.abs(x - stove.x) + pan.radius).toBeLessThan(stove.halfWidth);
    expect(depth - pan.radius).toBeGreaterThan(stove.front);
    expect(depth + pan.radius).toBeLessThan(stove.back);
    expect(height - stove.height).toBeGreaterThanOrEqual(0);
    expect(height - stove.height).toBeLessThan(1.5);
  });

  it('a mão não solta o cabo, em todo corpo', () => {
    for (const figure of FIGURE_IDS) {
      for (const [clip, from] of [['pan', PAN_GRAB], ['cook', 0]] as const) {
        for (let t = from; t <= 1; t += 0.04) {
          const { pan: held, joints } = solve(clip, t, 'social', figure, 0);
          const grip = onPan(held!, PAN_GRIP);
          expect(Math.hypot(...grip.map((v, i) => v - joints[8]![i]!)), `${figure} ${clip} ${t.toFixed(2)}`).toBeLessThan(2);
        }
      }
    }
  });

  it('a espátula chega ao fundo dela', () => {
    const { tool } = solve('cook', 0.1, 'social', 'male-slim', 0);
    const tip = inModule(tool!.at.map((v, i) => v + tool!.way[i]! * SPATULA) as Point);
    const bottom = inModule(panAt(1).at);
    expect(Math.hypot(tip.x - bottom.x, tip.depth - bottom.depth)).toBeLessThan(pan.radius);
    expect(Math.abs(tip.height - bottom.height)).toBeLessThan(5);
  });

  it('é de quem cozinha enquanto ele estiver lá', () => {
    const [stoveAt] = stovesOf(layout);
    const cook = { spot: 'stove', state: 'doing', targetX: middle! + KITCHEN_POSTS.stove.x, targetFloor: 0 } as const;
    expect(cooksAt(stoveAt!, cook)).toBe(true);
    expect(cooksAt(stoveAt!, { ...cook, state: 'moving' })).toBe(false);
    // Pôr e guardar cabem na menor vez de cozinhar, que é de 8 s
    expect(PAN_SECONDS * 2).toBeLessThan(8 / 2);
  });
});

describe('desenho da porta', () => {
  it('o nome cabe no alto da porta, sem encostar no puxador, e as letras olham para fora', () => {
    const handle = DOOR_OUTSIDE[2]!;
    for (const { outline } of DOOR_NAME) {
      for (const [x, y] of outline) {
        expect(x).toBeGreaterThan(5);
        expect(x).toBeLessThan(FRIDGE_DOOR.width - 5);
        expect(y).toBeGreaterThan(handle.to[1] + 5);
        expect(y).toBeLessThan(FRIDGE_DOOR.height - 5);
      }
      // Área com sinal: positiva no sentido contrário ao do relógio, como o Wheels3D espera
      const area = outline.reduce((sum, [x, y], i) => {
        const [nextX, nextY] = outline[(i + 1) % outline.length]!;
        return sum + x * nextY - nextX * y;
      }, 0);
      expect(area).toBeGreaterThan(0);
    }
  });

  it('cada chapa tem um contorno sem dobras, no sentido contrário ao do relógio', () => {
    for (const plate of DOOR_OUTSIDE) {
      const outline = plateOutline(plate);
      const area = outline.reduce((sum, [x, y], i) => {
        const [a, b] = outline[(i + 1) % outline.length]!;
        return sum + (x * b - a * y) / 2;
      }, 0);
      expect(area).toBeGreaterThan(0);
      expect(plate.round * 2).toBeLessThanOrEqual(Math.min(plate.to[0] - plate.from[0], plate.to[1] - plate.from[1]));
    }
  });
});

describe('comidas', () => {
  it('sai das mãos na travessa do buffet, ao alcance de todo corpo, e fica lá', () => {
    for (const figure of FIGURE_IDS) {
      const { joints, foodAt } = solve('serve', 0.5, 'social', figure, 0);
      const dish = servedAt();
      for (const wrist of [joints[5]!, joints[8]!]) {
        expect(Math.hypot(wrist[0] - dish[0], wrist[1] - dish[1], wrist[2] - dish[2]), figure).toBeLessThan(8.5);
      }
      expect(foodAt).toEqual(dish);
      expect(solve('serve', 1, 'social', figure, 0).foodAt).toEqual(dish);
    }
  });

  it('mudam de cor depois de prontas', () => {
    for (const food of FOOD_IDS) expect(foodColor(food, true)).not.toBe(foodColor(food, false));
  });

  it('têm o tamanho real: perto de um Red de 10 cm, de 1 a 2 cm', () => {
    for (const food of FOOD_IDS) {
      expect(FOOD_SIZE[food]).toBeGreaterThanOrEqual(1);
      expect(FOOD_SIZE[food]).toBeLessThanOrEqual(2);
    }
  });

  it('só aparecem com quem pegou, leva, cozinha ou serve', () => {
    const held = (clip: Parameters<typeof solve>[0], t: number) => solve(clip, t, 'social', 'male-slim', 0).food;
    expect([held('fetch', 0.2), held('fetch', 0.9), held('carry', 0.5), held('eat', 0.5), held('cook', 0.5), held('pan', 0.5), held('serve', 0.5), held('walk', 0.5)])
      .toEqual([false, true, true, true, true, true, true, false]);
  });
});
