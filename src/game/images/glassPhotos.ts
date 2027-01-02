import type Phaser from 'phaser';
import type { Layout } from '../../sim/aquarium/layout.ts';
import { FLOORS } from '../../sim/aquarium/map.ts';
import { GLASS, glassRims, glassWalls, JOINT, JOINT_HALF, onRoof, type RimPart, wallJoints } from '../scenery/glass.ts';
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

/** Pinta todas as peças e diz onde cada uma vai. */
export function addGlass(scene: Phaser.Scene, layout: Layout): GlassPiece[] {
  return [...addJoints(scene, layout), ...addWalls(scene, layout), ...addRims(scene, layout), ...addEnds(scene)];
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
  paint(scene, 'glass-wall', GLASS_THICKNESS, WALL_HEIGHT, (context) => paintWall(context, GLASS_THICKNESS));
  // Na frente até do elevador (22): metade do vidro fica na casa dele.
  return glassWalls(layout).map(({ x, floor }) => ({
    key: 'glass-wall', left: x - GLASS_THICKNESS / 2, top: floorY(floor) + BOARD_THICKNESS + OVER - WALL_HEIGHT,
    width: GLASS_THICKNESS, height: WALL_HEIGHT, depth: 23,
  }));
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

/** A beirada das salas de vidro, na frente da que está na foto. As de salas do mesmo tamanho usam a mesma imagem. */
function addRims(scene: Phaser.Scene, layout: Layout): GlassPiece[] {
  const painted = new Set<string>();
  return glassRims(layout).map((part) => {
    const [xs, ys] = [part.corners.map(([x]) => x), part.corners.map(([, y]) => y)];
    const [left, top] = [Math.min(...xs), Math.min(...ys)];
    const [width, height] = [Math.max(...xs) - left, Math.max(...ys) - top];
    const key = `glass-rim-${part.corners.map(([x, y]) => `${Math.round(x - left)}.${Math.round(y - top)}`).join('-')}`;
    if (!painted.has(key)) paint(scene, key, width, height, (context) => paintRim(context, part, left, top));
    painted.add(key);
    // Na frente da ponta de um elevador (22,5): ali não há Red nenhum. Na entrada, atrás deles
    return { key, left, top, width, height, depth: part.hall ? 22.6 : 0.65 };
  });
}

/** Um pedaço da beirada. `left` e `top`: onde a imagem dele começa, no mapa. */
function paintRim(context: CanvasRenderingContext2D, { corners, from, to }: RimPart, left: number, top: number): void {
  const [a, , , d] = corners;
  // Nos lados a cor muda na horizontal; no piso e no teto, na vertical
  const upright = corners[1][0] === a[0];
  const gradient = upright
    ? context.createLinearGradient(a[0] - left, 0, d[0] - left, 0)
    : context.createLinearGradient(0, a[1] - top, 0, d[1] - top);
  gradient.addColorStop(0, from);
  gradient.addColorStop(1, to);
  context.fillStyle = gradient;
  context.beginPath();
  for (const [x, y] of corners) context.lineTo(x - left, y - top);
  context.fill();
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
