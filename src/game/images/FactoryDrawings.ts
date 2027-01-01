import type Phaser from 'phaser';
import { FACTORY } from '../../sim/furniture/index.ts';
import { FLIGHT_TOP, type FactoryUnit } from '../mechanisms/factoryMachines.ts';
import { BLADE, FactoryShapes, MOTORS, poseWeights } from '../mechanisms/factoryShapes.ts';
import type { Project } from '../residents/ResidentMotion.ts';
import type { MeshPart } from '../webgl/Mesh.ts';
import { addPhoto } from './photo.ts';

// O robô e o drone da fábrica de armas no modo de imagens. São as mesmas malhas do 3D, pintadas em um canvas, ponto a ponto, com a
// profundidade de cada um: só ordenar os triângulos do fundo para a frente deixaria as juntas aparecerem através da casca. Isso é lento demais para todo quadro: cada pose do robô e cada altura do drone é pintada uma
// vez só, na primeira vez que aparece, e depois reaproveitada.

/** Pontos da imagem por unidade do mapa. */
const SCALE = 2;
/** Quantas vezes maior a foto é pintada, antes de ser reduzida. */
const SMOOTH = 2;
/** Fotos da guarda e da esquiva, e do voo. */
const [DODGES, HEIGHTS] = [12, 8];
/** Pouco mais ao fundo que o Red diante de cada um. */
const layerAt = (depth: number) => 10 - (depth + 3) / 100;

/** Um ponto da malha na sala: x a partir do meio da sala, altura e profundidade. */
type Place = (at: number) => { x: number; y: number; depth: number };
/** Uma foto pronta: o nome dela e o canto de cima, à esquerda, no mapa. */
interface Shot { key: string; left: number; top: number }

export class FactoryDrawings {
  private readonly shapes = new FactoryShapes();
  private readonly shots = new Map<string, Shot>();
  private readonly drawings: { unit: FactoryUnit; robot: Phaser.GameObjects.Image; drone: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image }[];

  constructor(private readonly scene: Phaser.Scene, units: readonly FactoryUnit[], private readonly project: Project) {
    if (units.length) addShadowPhoto(scene);
    this.drawings = units.map((unit) => {
      const add = (depth: number, key = '__DEFAULT') => scene.add.image(0, 0, key).setOrigin(0).setDepth(depth).setVisible(false);
      const { robot, drone } = FACTORY;
      const under = add(0.2, SHADOW).setOrigin(0.5);
      const spot = project(unit.x + robot.x + 2, unit.floor, robot.depth, 0);
      under.setPosition(spot.x, spot.y).setDisplaySize(50 * spot.scale, 13).setVisible(true);
      return { unit, robot: add(layerAt(robot.depth)), drone: add(layerAt(drone.depth)), shadow: add(0.2, SHADOW).setOrigin(0.5) };
    });
  }

  /** Mostra a foto da pose e da altura de agora. */
  draw(visible: Phaser.Geom.Rectangle): void {
    for (const { unit, robot, drone, shadow } of this.drawings) {
      const { x, floor, dodge, height, spin } = unit;
      const at = this.project(x, floor, 0, 0);
      const shown = at.x - 200 < visible.right && at.x + 200 > visible.left && at.y - 200 < visible.bottom && at.y > visible.top;
      for (const image of [robot, drone, shadow]) image.setVisible(shown);
      if (!shown) continue;
      const pose = Math.round((dodge / 2) * DODGES);
      show(robot, this.shot(`robot-${pose}`, unit, () => this.robotAt((pose / DODGES) * 2)));

      const level = Math.round((height / FLIGHT_TOP) * HEIGHTS);
      const near = (level / HEIGHTS) * FLIGHT_TOP;
      const flying = spin > 0.5;
      const shot = this.shot(`drone-${level}-${flying ? 'on' : 'off'}`, unit, () => this.droneAt(near, flying));
      show(drone, shot);
      // A foto mais perto desta altura, posta na altura certa
      const up = (tall: number) => this.project(x + FACTORY.drone.x, floor, FACTORY.drone.depth, tall).y;
      drone.y += up(height) - up(near);
      const ground = this.project(x + FACTORY.drone.x, floor, FACTORY.drone.depth, 0);
      const size = 62 / (1 + height / 90);
      shadow.setPosition(ground.x, ground.y).setDisplaySize(size * ground.scale, size * 0.26);
    }
  }

  /** A foto com este nome. `paint` só roda na primeira vez. */
  private shot(name: string, { x, floor }: FactoryUnit, paint: () => { faces: Face[]; discs: Disc[] }): Shot {
    const key = `factory-${name}-${floor}-${Math.round(x)}`;
    const made = this.shots.get(key);
    if (made) return made;
    const { faces, discs } = paint();
    const screen = (one: ReturnType<Place>) => this.project(x + one.x, floor, one.depth, one.y);
    const shapes = faces.map(({ points, color }) => ({ color, points: points.map((one) => ({ ...screen(one), depth: one.depth })) }));
    const rounds = discs.map((disc) => disc.map(screen));
    const all = [...shapes.flatMap(({ points }) => points), ...rounds.flat()];
    const [xs, ys] = [all.map((point) => point.x), all.map((point) => point.y)];
    const [left, top] = [Math.min(...xs) - 1, Math.min(...ys) - 1];
    const { context } = addPhoto(this.scene, key, Math.ceil((Math.max(...xs) + 1 - left) * SCALE), Math.ceil((Math.max(...ys) + 1 - top) * SCALE));
    const { canvas: { width, height } } = context;
    // Pintada maior e reduzida: é o que deixa a beirada macia
    context.imageSmoothingQuality = 'high';
    context.drawImage(paintFaces(shapes, left, top, width * SMOOTH, height * SMOOTH), 0, 0, width, height);
    context.setTransform(SCALE, 0, 0, SCALE, -left * SCALE, -top * SCALE);
    context.fillStyle = 'rgba(40,42,48,0.34)';
    for (const round of rounds) {
      context.beginPath();
      for (const point of round) context.lineTo(point.x, point.y);
      context.fill();
    }
    const shot = { key, left, top };
    this.shots.set(key, shot);
    return shot;
  }

  /** As faces de um pedaço da malha, com a cor média de cada uma. */
  private facesOf(part: MeshPart, place: Place): Face[] {
    const { indices, colors } = this.shapes;
    const faces: Face[] = [];
    for (let i = part.first; i < part.first + part.count; i += 3) {
      const corners = indices.slice(i, i + 3);
      const points = corners.map(place);
      const [red, green, blue] = [0, 1, 2].map((channel) => Math.round(corners.reduce((sum, at) => sum + colors[at * 4 + channel]!, 0) / 3));
      faces.push({ points, color: [red!, green!, blue!] });
    }
    return faces;
  }

  private robotAt(dodge: number): { faces: Face[]; discs: Disc[] } {
    const { numbers } = this.shapes;
    const weights = poseWeights(dodge);
    const at = (vertex: number, axis: number) => weights.reduce((sum, weight, pose) => sum + weight * numbers[vertex * 9 + pose * 3 + axis]!, 0);
    const { robot } = FACTORY;
    return { faces: this.facesOf(this.shapes.robot, (v) => ({ x: robot.x + at(v, 0), y: at(v, 1), depth: robot.depth + at(v, 2) })), discs: [] };
  }

  /** Voando, as hélices são círculos quase transparentes: giram rápido demais para se ver as pás. */
  private droneAt(height: number, flying: boolean): { faces: Face[]; discs: Disc[] } {
    const { shapes, shapes: { numbers } } = this;
    const { x, depth } = FACTORY.drone;
    const faces = this.facesOf(shapes.drone, (v) => ({ x: x + numbers[v * 9]!, y: height + numbers[v * 9 + 1]!, depth: depth + numbers[v * 9 + 2]! }));
    if (flying) {
      return { faces, discs: MOTORS.map(([aside, up, front]) => Array.from({ length: 24 }, (_, i) => {
        const angle = (i / 24) * Math.PI * 2;
        return { x: x + aside + Math.cos(angle) * BLADE, y: height + up, depth: depth - front + Math.sin(angle) * BLADE };
      })) };
    }
    const blades = MOTORS.flatMap(([aside, up, front], i) => {
      const [cos, sin] = [Math.cos(0.6 + i), Math.sin(0.6 + i)];
      return this.facesOf(shapes.blade, (v) => {
        const [bx, by, bz] = [numbers[v * 9]!, numbers[v * 9 + 1]!, numbers[v * 9 + 2]!];
        return { x: x + aside + bx * cos - bz * sin, y: height + up + by, depth: depth - front + bx * sin + bz * cos };
      });
    });
    return { faces: [...faces, ...blades], discs: [] };
  }
}
/** Um triângulo na sala. */
interface Face { points: ReturnType<Place>[]; color: [red: number, green: number, blue: number] }
/** O contorno de um círculo. */
type Disc = ReturnType<Place>[];

function show(image: Phaser.GameObjects.Image, { key, left, top }: Shot): void {
  if (image.texture.key !== key) image.setTexture(key).setScale(1 / SCALE);
  image.setPosition(left, top);
}

/** Pinta os triângulos. Em cada ponto fica o que está mais perto do vidro, como na placa de vídeo (z-buffer). */
function paintFaces(
  faces: readonly { points: readonly { x: number; y: number; depth: number }[]; color: Face['color'] }[],
  left: number, top: number, width: number, height: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(width, height);
  const nearest = new Float32Array(width * height).fill(Infinity);
  const zoom = SCALE * SMOOTH;
  for (const { points, color } of faces) {
    const [a, b, c] = points.map(({ x, y, depth }) => ({ x: (x - left) * zoom, y: (y - top) * zoom, depth })) as [Corner, Corner, Corner];
    const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
    if (Math.abs(area) < 1e-6) continue;
    const [right, bottom] = [Math.min(width - 1, Math.max(a.x, b.x, c.x)), Math.min(height - 1, Math.max(a.y, b.y, c.y))];
    for (let y = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))); y <= bottom; y++) {
      for (let x = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))); x <= right; x++) {
        const [px, py] = [x + 0.5, y + 0.5];
        // O quanto o ponto é de cada canto; negativo = fora do triângulo
        const ofB = ((px - a.x) * (c.y - a.y) - (c.x - a.x) * (py - a.y)) / area;
        const ofC = ((b.x - a.x) * (py - a.y) - (px - a.x) * (b.y - a.y)) / area;
        if (ofB < 0 || ofC < 0 || ofB + ofC > 1) continue;
        const depth = a.depth + (b.depth - a.depth) * ofB + (c.depth - a.depth) * ofC;
        const at = y * width + x;
        if (depth >= nearest[at]!) continue;
        nearest[at] = depth;
        image.data.set(color, at * 4);
        image.data[at * 4 + 3] = 255;
      }
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}
interface Corner { x: number; y: number; depth: number }

const SHADOW = 'factory-shadow';
/** Uma mancha redonda e macia, esticada embaixo de cada um. */
function addShadowPhoto(scene: Phaser.Scene): void {
  const { context } = addPhoto(scene, SHADOW, 64, 64);
  const fade = context.createRadialGradient(32, 32, 3, 32, 32, 32);
  fade.addColorStop(0, 'rgba(0,0,0,0.5)');
  fade.addColorStop(0.5, 'rgba(0,0,0,0.3)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = fade;
  context.fillRect(0, 0, 64, 64);
}
