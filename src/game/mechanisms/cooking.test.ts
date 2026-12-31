import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { BUFFET_SIDE, KITCHEN, KITCHEN_POSTS } from '../../sim/furniture/index.ts';
import { FOOD_IDS, FOOD_SIZE } from '../../sim/residents/food.ts';
import { CHARACTER_SCALE } from '../residents/characters.ts';
import { FIGURE_IDS, PAN_AT, PAN_GRIP, servedAt, solve, SPATULA, takenAt, WORK_YAW } from '../residents/poses/index.ts';
import { PAN_SECONDS } from '../../sim/world/settings.ts';
import { foodColor, stovesOf } from './cooking.ts';

const layout = new Layout(readPlan(['i|c']));
const { stove, pan } = KITCHEN;
const [middle] = layout.rooms.filter(({ activity }) => activity === 'cook').map(({ left, width }) => left + width / 2);

describe('frigideira', () => {
  type Point = [number, number, number];
  /** Um ponto visto por quem cozinha, no módulo. */
  const inModule = ([aside, up, ahead]: Point) => {
    const [cos, sin] = [Math.cos(WORK_YAW.cook), Math.sin(WORK_YAW.cook)];
    return {
      x: KITCHEN_POSTS.stove.x + (aside * cos + ahead * sin) * CHARACTER_SCALE,
      depth: KITCHEN_POSTS.stove.depth + (aside * sin - ahead * cos) * CHARACTER_SCALE,
      height: up * CHARACTER_SCALE,
    };
  };

  it('fica sempre inteira em cima da chapa', () => {
    const { x, depth, height } = inModule(PAN_AT);
    expect(Math.abs(x - stove.x) + pan.radius).toBeLessThan(stove.halfWidth);
    expect(depth - pan.radius).toBeGreaterThan(stove.front);
    expect(depth + pan.radius).toBeLessThan(stove.back);
    expect(height - stove.height).toBeGreaterThanOrEqual(0);
    expect(height - stove.height).toBeLessThan(1.5);
  });

  it('a mão não solta o cabo, em todo corpo', () => {
    for (const figure of FIGURE_IDS) {
      for (const [clip, from] of [['pan', 0.5], ['cook', 0]] as const) {
        for (let t = from; t <= 1; t += 0.04) {
          const { joints } = solve(clip, t, 'healthy', figure, 0);
          expect(
            Math.hypot(...PAN_AT.map((v, i) => v + PAN_GRIP[i]! - joints[8]![i]!)),
            `${figure} ${clip} ${t.toFixed(2)}`,
          ).toBeLessThan(2);
        }
      }
    }
  });

  it('a espátula chega ao fundo dela', () => {
    const { tool } = solve('cook', 0.1, 'healthy', 'male-slim', 0);
    const tip = inModule(tool!.at.map((v, i) => v + tool!.way[i]! * SPATULA) as Point);
    const bottom = inModule(PAN_AT);
    expect(Math.hypot(tip.x - bottom.x, tip.depth - bottom.depth)).toBeLessThan(pan.radius);
    expect(Math.abs(tip.height - bottom.height)).toBeLessThan(5);
  });

  it('há uma por sanduicheira, e pôr e tirar a comida cabem na vez de cozinhar', () => {
    expect(stovesOf(layout)[0]!.x).toBeCloseTo(middle! + KITCHEN_POSTS.stove.x, 5);
    // Pôr e tirar a comida cabem na menor vez de cozinhar, que é de 8 s
    expect(PAN_SECONDS * 2).toBeLessThan(8 / 2);
  });
});

describe('comidas', () => {
  it('sai das mãos na travessa do buffet, ao alcance de todo corpo, e fica lá', () => {
    for (const figure of FIGURE_IDS) {
      const { joints, foodAt } = solve('serve', 0.5, 'healthy', figure, 0);
      const dish = servedAt();
      for (const wrist of [joints[5]!, joints[8]!]) {
        expect(Math.hypot(wrist[0] - dish[0], wrist[1] - dish[1], wrist[2] - dish[2]), figure).toBeLessThan(8.5);
      }
      expect(foodAt).toEqual(dish);
      expect(solve('serve', 1, 'healthy', figure, 0).foodAt).toEqual(dish);
    }
  });

  it('quem pega no buffet alcança a comida pelo lado, e só a tem nas mãos depois disso', () => {
    // A animação supõe a comida bem à frente dele: o giro precisa apontar para ela
    const { x, depth, reach } = BUFFET_SIDE;
    expect(Math.atan2(x - reach.x, -(reach.depth - depth))).toBeCloseTo(WORK_YAW.take, 1);
    for (const figure of FIGURE_IDS) {
      const { joints } = solve('take', 0.3, 'healthy', figure, 0);
      const food = takenAt();
      for (const wrist of [joints[5]!, joints[8]!]) {
        expect(Math.hypot(wrist[0] - food[0], wrist[1] - food[1], wrist[2] - food[2]), figure).toBeLessThan(8.5);
      }
      expect(solve('take', 0, 'healthy', figure, 0).foodAt).toEqual(food);
      expect(solve('take', 1, 'healthy', figure, 0).foodAt![2]).toBeLessThan(food[2] / 2 + 2);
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
    const held = (clip: Parameters<typeof solve>[0], t: number) => solve(clip, t, 'healthy', 'male-slim', 0).food;
    expect([
      held('fetch', 0.2),
      held('fetch', 0.9),
      held('carry', 0.5),
      held('eat', 0.5),
      held('cook', 0.5),
      held('pan', 0.5),
      held('serve', 0.5),
      held('walk', 0.5),
    ]).toEqual([false, true, true, true, true, true, true, false]);
  });
});
