import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import type { Food } from '../../sim/residents/food.ts';

// O que se vê em cima da chapa da cozinha: onde ficam as frigideiras e a cor de cada comida, crua e pronta.

/** Quanto dura segurar o cabo e pôr a comida na frigideira, ou tirá-la e soltar o cabo. */
export const PAN_SECONDS = 1.3;
/** Onde fica quem cozinha, em cada sanduicheira. A frigideira é desenhada a partir deste ponto. */
export interface Stove { room: Room; x: number; floor: number }
/** Todas as sanduicheiras do aquário. */
export const stovesOf = (layout: Layout): Stove[] =>
  layout.rooms.flatMap((room) =>
    layout
      .workSpots(room)
      .filter(({ kind }) => kind === 'stove')
      .map(({ x }) => ({ room, x: room.left + room.width / 2 + x, floor: room.floor })),
  );
/** Ferro escuro. */
export const PAN_COLOR = '#34363c';
/** Crua e depois de pronta: mais escura e tostada. */
const FOOD_COLORS: Record<Food, [raw: string, cooked: string]> = {
  sausage: ['#ef9a8c', '#b5523c'], cheese: ['#f9dc7c', '#dc922c'], tomato: ['#e5382c', '#a92a1c'],
  carrot: ['#f58f2e', '#c4621c'], broccoli: ['#58a844', '#2f6b28'],
};
/** A cor de uma comida, crua ou pronta. */
export const foodColor = (food: Food, cooked: boolean): string => FOOD_COLORS[food][cooked ? 1 : 0];
