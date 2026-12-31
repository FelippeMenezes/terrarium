import type Phaser from 'phaser';
import type { Room } from '../../sim/aquarium/layout.ts';
import { TOILET } from '../../sim/furniture/index.ts';
import { DOOR_COLUMNS, DOOR_HALF_ANGLE, DOOR_LIFT, DOOR_TRAVEL, doorRadius, doorShade, TOILET_DOOR, TOILET_KNOB } from '../mechanisms/toiletDoor.ts';
import { dropAngle, dropHeight, SHOWER, TOILET_COLORS, type Toilet } from '../mechanisms/toilets.ts';
import type { Project } from '../residents/ResidentMotion.ts';
import { FLOOR_HEIGHT } from '../scenery/rooms.ts';
import { addPhoto, canvasOf } from './photo.ts';

/** Na frente de quem está dentro e atrás de quem está diante da porta: a mesma conta de ResidentSprite. */
export const TOILET_LAYER = 10 - (TOILET.depth - TOILET.radius) / 100;
const GAP_STEPS = 12;

/** Uma imagem na frente da sala, e o pedaço do mapa que ela cobre. */
interface Layer {
  context: CanvasRenderingContext2D;
  image: Phaser.GameObjects.Image;
  left: number;
  top: number;
  width: number;
  height: number;
}
/** As imagens de um banheiro: a garrafa, a porta e a água. */
interface Drawing {
  toilet: Toilet;
  bottle: Phaser.GameObjects.Image;
  door: Layer;
  water: Phaser.GameObjects.Graphics;
  drawnAt: number | null;
}

/**
 * O banheiro no modo de imagens. As fotos não têm profundidade: a garrafa é recortada da foto da sala, sem o vão da porta, e
 * posta de novo na frente de quem está dentro. A porta é pintada por cima, e só quando se mexe.
 */
export class ToiletDrawings {
  private readonly drawings: Drawing[];

  constructor(
    private readonly scene: Phaser.Scene,
    toilets: readonly Toilet[],
    private readonly project: Project,
    photoOf: (room: Room) => string,
  ) {
    this.drawings = toilets.map((toilet) => {
      const photo = canvasOf(scene, photoOf(toilet.room));
      return {
        toilet,
        bottle: this.cutBottle(toilet, photo),
        door: this.addLayer(toilet, 'door', photo, TOILET_LAYER + 0.001),
        // Na frente da sombra: ver drawInToilet, em ResidentSprites
        water: scene.add
          .graphics()
          .setDepth(TOILET_LAYER + 0.004)
          .setVisible(false),
        drawnAt: null,
      };
    });
  }

  /** Um ponto em volta da garrafa, na tela. */
  private at({ x, floor }: Toilet, angle: number, height: number, radius: number): { x: number; y: number } {
    return this.project(x + Math.sin(angle) * radius, floor, TOILET.depth - Math.cos(angle) * radius, height);
  }

  /** Uma textura do tamanho da garrafa, na nitidez da foto da sala, já na régua do mapa. */
  private addLayer(toilet: Toilet, name: string, photo: HTMLCanvasElement, depth: number): Layer {
    const { scene } = this;
    const { room } = toilet;
    const [wide, tall] = [photo.width / room.width, photo.height / FLOOR_HEIGHT];
    const outside = TOILET.radius + DOOR_LIFT;
    const reach = outside + TOILET_KNOB.out;
    const [left, right] = [-1, 1].map(
      (side) => this.project(toilet.x + side * reach, toilet.floor, TOILET.depth - TOILET.radius, 0).x,
    ) as [number, number];
    const top = this.at(toilet, 0, TOILET.door.height + 6, outside).y;
    const bottom = this.at(toilet, 0, 0, outside).y + 1;
    const key = `toilet-${name}-${room.floor}-${Math.round(toilet.x)}`;
    const { canvas, context } = addPhoto(
      scene,
      key,
      Math.ceil((right - left) * wide),
      Math.ceil((bottom - top) * tall),
    );
    context.setTransform(wide, 0, 0, tall, -left * wide, -top * tall);
    const image = scene.add
      .image(left, top, key)
      .setOrigin(0)
      .setDisplaySize(canvas.width / wide, canvas.height / tall)
      .setDepth(depth)
      .setVisible(false);
    return { context, image, left, top, width: right - left, height: bottom - top };
  }

  /** Recorta a garrafa da foto da sala, menos o vão da porta. */
  private cutBottle(toilet: Toilet, photo: HTMLCanvasElement): Phaser.GameObjects.Image {
    const { room } = toilet;
    const { context, image } = this.addLayer(toilet, 'bottle', photo, TOILET_LAYER);
    const radius = TOILET.radius + 0.5;
    const [from, to] = [-1, 1].map(
      (side) => this.project(toilet.x + side * radius, toilet.floor, TOILET.depth, 0).x,
    ) as [number, number];
    // Só a garrafa, e não a parede dos lados dela
    context.save();
    context.beginPath();
    context.rect(from, room.floor * FLOOR_HEIGHT, to - from, FLOOR_HEIGHT);
    context.clip();
    context.drawImage(photo, room.left, room.floor * FLOOR_HEIGHT, room.width, FLOOR_HEIGHT);
    context.restore();
    const angles = Array.from(
      { length: GAP_STEPS + 1 },
      (_, i) => -DOOR_HALF_ANGLE + (i / GAP_STEPS) * DOOR_HALF_ANGLE * 2,
    );
    context.globalCompositeOperation = 'destination-out';
    context.beginPath();
    for (const angle of angles) {
      const { x, y } = this.at(toilet, angle, TOILET.door.height, radius);
      context.lineTo(x, y);
    }
    for (const angle of angles.reverse()) {
      const { x, y } = this.at(toilet, angle, 0, radius);
      context.lineTo(x, y + 2);
    }
    context.fill();
    return image;
  }

  /** Refaz a porta dos que mudaram e a água dos que têm alguém no banho. */
  draw(visible: Phaser.Geom.Rectangle): void {
    for (const drawing of this.drawings) {
      const { toilet, bottle, door, water } = drawing;
      const shown =
        bottle.x < visible.right &&
        bottle.x + bottle.displayWidth > visible.left &&
        bottle.y < visible.bottom &&
        bottle.y + bottle.displayHeight > visible.top;
      bottle.setVisible(shown);
      door.image.setVisible(shown);
      water.setVisible(shown && toilet.shower !== null);
      if (water.visible) this.drawShower(toilet, water);
      if (!shown || drawing.drawnAt === toilet.open) continue;
      drawing.drawnAt = toilet.open;
      this.drawDoor(toilet, door);
    }
  }

  /** Risca os fios de água. */
  private drawShower(toilet: Toilet, water: Phaser.GameObjects.Graphics): void {
    water.clear().fillStyle(parseInt(SHOWER.color.slice(1), 16), 0.9);
    for (let i = 0; i < SHOWER.drops; i++) {
      const height = dropHeight(i, toilet.shower ?? 0);
      if (height === null) continue;
      const { x, y } = this.at(toilet, dropAngle(i), height, TOILET.radius);
      water.fillTriangle(x - SHOWER.wide / 2, y, x + SHOWER.wide / 2, y, x, y - SHOWER.length);
    }
  }

  /** Tira por tira, da direita para a esquerda, cada uma passando por baixo da seguinte: assim não sobra risco entre elas. */
  private drawDoor(toilet: Toilet, { context, left, top, width, height: tall }: Layer): void {
    const print = canvasOf(this.scene, TOILET_DOOR.name);
    const turn = toilet.open * DOOR_TRAVEL;
    const face = doorRadius(toilet.open);
    const step = (DOOR_HALF_ANGLE * 2) / DOOR_COLUMNS;
    context.clearRect(left - 1, top - 1, width + 2, tall + 2);
    for (let i = DOOR_COLUMNS - 1; i >= 0; i--) {
      const start = i * step - DOOR_HALF_ANGLE;
      // O que já passou para trás da garrafa não aparece
      if (start + step - turn <= -Math.PI / 2) continue;
      const from = this.at(toilet, Math.max(-Math.PI / 2, start - turn), 0, face).x;
      const to = this.at(toilet, start + step - turn, 0, face).x;
      const middle = Math.max(-Math.PI / 2, start + step / 2 - turn);
      const high = this.at(toilet, middle, TOILET.door.height, face).y;
      const low = this.at(toilet, middle, 0, face).y;
      const wide = to - from + (i > 0 ? 0.4 : 0);
      context.drawImage(
        print,
        (i / DOOR_COLUMNS) * print.width,
        0,
        print.width / DOOR_COLUMNS,
        print.height,
        to - wide,
        high,
        wide,
        low - high,
      );
      const shade = 1 - doorShade(start + step / 2, middle);
      if (shade < 0.01) continue;
      context.fillStyle = `rgba(0, 0, 0, ${shade})`;
      context.fillRect(from, high, to - from, low - high);
    }
    const { angle, height, radius, out } = TOILET_KNOB;
    if (angle - turn > -1.3) {
      const { x, y } = this.at(toilet, angle - turn, height, face + out);
      for (const [color, size] of [[TOILET_COLORS.knobDark, 1], [TOILET_COLORS.knob, 0.65]] as const) {
        context.fillStyle = color;
        context.beginPath();
        context.arc(x, y - (1 - size) * 0.8, radius * 0.8 * size, 0, Math.PI * 2);
        context.fill();
      }
    }
  }
}
