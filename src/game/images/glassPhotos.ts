import type Phaser from 'phaser';
import type { Layout } from '../../sim/aquarium/layout.ts';
import { FLOORS, MODULE_WIDTH } from '../../sim/aquarium/map.ts';
import { GLASS, glassDecks, glassWalls, JOINT, JOINT_HALF, onRoof, wallJoints } from '../scenery/glass.ts';
import { BOARD_THICKNESS, floorY, GLASS_THICKNESS, MAP_WIDTH, ROOM_INNER, SIDE_MARGIN } from '../scenery/rooms.ts';
import { addPhoto, fillGradient } from './photo.ts';

// O vidro do modo de imagens. O que depende da sala vizinha não pode estar na foto da sala: é pintado aqui, uma vez, e
// posto por cima. No 3D, a mesma coisa é feita por tankShapes.ts.

/** Uma peça de vidro no lugar dela. `depth`: a ordem de pintura do Phaser, a maior na frente. */
interface GlassPiece { key: string; left: number; top: number; width: number; height: number; depth: number }

/** Pontos da imagem por unidade do mapa. */
const SCALE = 3;
/** As emendas de cima e de baixo de uma parede cobrem a tábua e avançam um pouco sobre o vidro. */
const OVER = JOINT_HALF - BOARD_THICKNESS / 2;
const WALL_HEIGHT = ROOM_INNER.height + (BOARD_THICKNESS + OVER) * 2;
/** Grossura do vidro deitado das salas de vidro: ele ocupa também o lugar da tábua. */
const DECK_HEIGHT = GLASS_THICKNESS + BOARD_THICKNESS;

/** Ao lado de uma sala de vidro (`bare`) não há tábua, e o vidro toma o lugar dela. */
const extra = (bare: boolean) => (bare ? BOARD_THICKNESS : 0);
const wallName = ([left, right]: readonly [boolean, boolean]) => `glass-wall-${Number(left)}${Number(right)}`;
const deckName = (width: number) => `glass-deck-${width}`;

/** Pinta todas as peças e diz onde cada uma vai. */
export function addGlass(scene: Phaser.Scene, layout: Layout): GlassPiece[] {
  return [...addJoints(scene, layout), ...addWalls(scene, layout), ...addDecks(scene, layout), ...addEnds(scene)];
}

/** Uma foto na régua do mapa: `draw` pinta em unidades, e não em pontos da imagem. */
function paint(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
): void {
  const { canvas, context } = addPhoto(scene, key, Math.round(width * SCALE), Math.round(height * SCALE));
  context.scale(canvas.width / width, canvas.height / height);
  draw(context);
}

/** Emendas do vidro nas paredes entre salas. As dos elevadores já estão na foto deles. */
function addJoints(scene: Phaser.Scene, layout: Layout): GlassPiece[] {
  const width = JOINT_HALF * 2;
  paint(scene, 'glass-joint', width, GLASS_THICKNESS, (context) => {
    // De fora para dentro: cada trecho cobre o meio do anterior.
    for (const [, to, top, bottom] of JOINT) {
      fillGradient(context, 0, GLASS_THICKNESS, [[0, top], [1, bottom]]);
      context.fillRect(JOINT_HALF - to, 0, to * 2, GLASS_THICKNESS);
    }
  });
  return [...onRoof(wallJoints(layout)), ...wallJoints(layout)].map(({ x, floor }) => ({
    key: 'glass-joint',
    left: x - JOINT_HALF,
    top: floorY(floor) + BOARD_THICKNESS,
    width,
    height: GLASS_THICKNESS,
    depth: 0.6,
  }));
}

/** O vidro em pé de cada parede. */
function addWalls(scene: Phaser.Scene, layout: Layout): GlassPiece[] {
  const walls = glassWalls(layout);
  for (const bare of new Map(walls.map((wall) => [wallName(wall.bare), wall.bare])).values()) {
    const width = GLASS_THICKNESS + extra(bare[0]) + extra(bare[1]);
    paint(scene, wallName(bare), width, WALL_HEIGHT, (context) => paintWall(context, width));
  }
  // Na frente até do elevador (22): metade do vidro fica na casa dele.
  return walls.map(({ x, floor, bare }) => {
    const [left, right] = [extra(bare[0]), extra(bare[1])];
    return {
      key: wallName(bare), left: x - GLASS_THICKNESS / 2 - left, top: floorY(floor) + BOARD_THICKNESS + OVER - WALL_HEIGHT,
      width: GLASS_THICKNESS + left + right, height: WALL_HEIGHT, depth: 23,
    };
  });
}

/** O vidro em pé, com os reflexos e as emendas de metal. */
function paintWall(context: CanvasRenderingContext2D, width: number): void {
  fillGradient(context, width, 0, GLASS);
  context.fillRect(0, 0, width, WALL_HEIGHT);
  // Dois reflexos inclinados
  for (const [from, tall, alpha] of [[42, 36, 0.24], [96, 9, 0.16]] as const) {
    context.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    context.beginPath();
    context.moveTo(0, from + width);
    context.lineTo(width, from);
    context.lineTo(width, from + tall);
    context.lineTo(0, from + tall + width);
    context.fill();
  }
  // A emenda de metal de cima e a de baixo
  for (const middle of [JOINT_HALF, WALL_HEIGHT - JOINT_HALF]) {
    context.save();
    context.translate(0, middle - JOINT_HALF);
    for (const [, to, light, dark] of JOINT) {
      fillGradient(context, 0, JOINT_HALF * 2, [[0, light], [1, dark]]);
      context.fillRect(0, JOINT_HALF - to, width, to * 2);
    }
    context.restore();
  }
}

/** O piso e o teto das salas de vidro, na frente das tábuas que estão nas fotos. */
function addDecks(scene: Phaser.Scene, layout: Layout): GlassPiece[] {
  const decks = glassDecks(layout);
  for (const width of new Set(decks.map((deck) => deck.width))) {
    paint(scene, deckName(width), width, DECK_HEIGHT, (context) => paintDeck(context, width));
  }
  return decks.map(({ left, width, floor, at }) => ({
    key: deckName(width), left, top: at === 'floor' ? floorY(floor) : floorY(floor - 1) + BOARD_THICKNESS,
    width, height: DECK_HEIGHT, depth: 0.65,
  }));
}

/** O vidro deitado, com um par de reflexos a cada tanto. */
function paintDeck(context: CanvasRenderingContext2D, width: number): void {
  const tall = DECK_HEIGHT;
  fillGradient(context, 0, tall, GLASS);
  context.fillRect(0, 0, width, tall);
  for (let x = 40; x + tall + 70 < width; x += MODULE_WIDTH * 0.8) {
    for (const [from, wide, alpha] of [[0, 36, 0.26], [60, 9, 0.18]] as const) {
      context.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      context.beginPath();
      context.moveTo(x + from + tall, 0);
      context.lineTo(x + from + tall + wide, 0);
      context.lineTo(x + from + wide, tall);
      context.lineTo(x + from, tall);
      context.fill();
    }
  }
}

/** Entre a última sala e a moldura, o vidro deitado continua, fora da foto da sala. */
function addEnds(scene: Phaser.Scene): GlassPiece[] {
  paint(scene, 'glass-end', SIDE_MARGIN, GLASS_THICKNESS, (context) => {
    fillGradient(context, 0, GLASS_THICKNESS, GLASS);
    context.fillRect(0, 0, SIDE_MARGIN, GLASS_THICKNESS);
  });
  // O andar -1 é o vidro em cima do aquário
  return Array.from({ length: FLOORS + 1 }, (_, i) => i - 1).flatMap((floor) => [-SIDE_MARGIN, MAP_WIDTH].map((left) => (
    { key: 'glass-end', left, top: floorY(floor) + BOARD_THICKNESS, width: SIDE_MARGIN, height: GLASS_THICKNESS, depth: 0.6 })));
}
