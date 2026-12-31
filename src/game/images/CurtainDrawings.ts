import type Phaser from 'phaser';
import type { Room } from '../../sim/aquarium/layout.ts';
import { BUNK } from '../../sim/furniture/index.ts';
import {
  CLOTH, CLOTH_SHADE, CLOTH_STRIPS, type Curtain, type Heart, HEART_OUTLINE, heartAt, HEARTS,
} from '../mechanisms/curtains.ts';
import type { Project } from '../residents/ResidentMotion.ts';
import { FLOOR_HEIGHT } from '../scenery/rooms.ts';
import { type Color, hex, lit } from '../webgl/color.ts';

/** A mesma conta de ResidentSprite: quanto mais longe do vidro, mais atrás. */
const layerAt = (depth: number) => 10 - depth / 100;
const packed = ([red, green, blue]: Color) => (Math.round(red) << 16) | (Math.round(green) << 8) | Math.round(blue);

/** As imagens de uma cortina, criadas só quando ela é usada pela primeira vez. */
interface Drawing {
  cloth: Phaser.GameObjects.Graphics;
  hearts: Phaser.GameObjects.Graphics;
  /** A escada, recortada da foto da sala: fica na frente do pano e de quem está na cama. */
  ladder: Phaser.GameObjects.Image[];
  drawnAt: number;
}

/** As cortinas das camas de baixo e os corações, no modo de imagens. */
export class CurtainDrawings {
  private readonly drawings = new Map<Curtain, Drawing>();
  private readonly at: Heart = { x: 0, y: 0, size: 0 };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly curtains: readonly Curtain[],
    private readonly project: Project,
    private readonly photoOf: (room: Room) => string,
  ) {}

  /** Refaz o pano dos que se mexeram e os corações. Beliche sem casal não custa nada. */
  draw(visible: Phaser.Geom.Rectangle): void {
    for (const curtain of this.curtains) {
      const { x, floor, closed, used, hearts } = curtain;
      const known = this.drawings.get(curtain);
      const top = floor * FLOOR_HEIGHT;
      const shown = (used || closed > 0) && x + 60 > visible.left && x - 60 < visible.right
        && top < visible.bottom && top + FLOOR_HEIGHT > visible.top;
      if (!shown && !known) continue;
      const drawing = known ?? this.create(curtain);
      for (const piece of drawing.ladder) piece.setVisible(shown);
      drawing.cloth.setVisible(shown && closed > 0);
      drawing.hearts.setVisible(shown && hearts !== null);
      if (!shown) continue;
      if (drawing.drawnAt !== closed) this.drawCloth(curtain, drawing);
      if (hearts !== null) this.drawHearts(curtain, drawing.hearts, hearts);
    }
  }

  private create(curtain: Curtain): Drawing {
    const { scene } = this;
    const drawing = {
      cloth: scene.add.graphics().setDepth(layerAt(CLOTH.front)),
      hearts: scene.add.graphics().setDepth(layerAt(HEARTS.depth)),
      ladder: this.cutLadder(curtain),
      drawnAt: 0,
    };
    this.drawings.set(curtain, drawing);
    return drawing;
  }

  /** Os dois montantes e os degraus, em retângulos da foto da sala. Não gasta memória: é a mesma foto, recortada. */
  private cutLadder({ room, x, floor }: Curtain): Phaser.GameObjects.Image[] {
    const { scene } = this;
    const depth = BUNK.front - 3.4;
    // A escada fica do lado do meio do módulo
    const module = room.width / room.modules;
    const inner = ((x - room.left) % module) < module / 2 ? 1 : -1;
    const middle = x + inner * BUNK.ladder;
    const [left, top] = [room.left, floor * FLOOR_HEIGHT];
    const cut = (from: number, to: number, low: number, high: number) => {
      const image = scene.add.image(left, top, this.photoOf(room)).setOrigin(0).setDepth(layerAt(depth));
      image.setDisplaySize(room.width, FLOOR_HEIGHT);
      const [start, end] = [this.project(from, floor, depth, high), this.project(to, floor, depth, low)];
      const [wide, tall] = [image.width / room.width, image.height / FLOOR_HEIGHT];
      return image.setCrop((start.x - left) * wide, (start.y - top) * tall, (end.x - start.x) * wide, (end.y - start.y) * tall);
    };
    const rails = [-13, 13].map((side) => cut(middle + side - 1.7, middle + side + 1.7, 0, BUNK.rise + 34));
    const rungs = Array.from({ length: BUNK.rungs }, (_, i) => {
      const height = ((i + 1) / BUNK.rungs) * BUNK.rise;
      return cut(middle - 16.5, middle + 18, height - 1.6, height + 1.6);
    });
    return [...rails, ...rungs];
  }

  /** Tira por tira: primeiro os lados, e a frente por cima. */
  private drawCloth({ x, floor, closed }: Curtain, drawing: Drawing): void {
    const { cloth } = drawing;
    drawing.drawnAt = closed;
    cloth.clear();
    const { top, bottom } = CLOTH;
    const fall = (top - bottom) * closed;
    const at = ({ x: aside, depth }: { x: number; depth: number }, down: number) =>
      this.project(x + aside, floor, depth, top - fall * down);
    for (const front of [false, true]) {
      for (const { from, to, side, color } of CLOTH_STRIPS) {
        if ((side === 0) !== front) continue;
        for (const [high, low, light] of [
          [0, CLOTH_SHADE.until / 2, CLOTH_SHADE.light], [CLOTH_SHADE.until / 2, CLOTH_SHADE.until, 0.85], [CLOTH_SHADE.until, 1, 1],
        ] as const) {
          const corners = [at(from, high), at(to, high), at(to, low), at(from, low)];
          // Um pouco mais larga: sem isto, sobraria um risco entre uma tira e outra
          if (front) for (const i of [1, 2]) corners[i]!.x += 0.35;
          cloth.fillStyle(packed(lit(color, light))).fillPoints(corners, true);
        }
      }
    }
  }

  private drawHearts({ x, floor }: Curtain, graphics: Phaser.GameObjects.Graphics, seconds: number): void {
    const { at } = this;
    graphics.clear().fillStyle(packed(hex(HEARTS.color)));
    for (let i = 0; i < HEARTS.count; i++) {
      if (!heartAt(at, i, seconds)) continue;
      const { x: middle, y, scale } = this.project(x + at.x, floor, HEARTS.depth, at.y);
      const size = at.size * scale;
      graphics.beginPath();
      HEART_OUTLINE.forEach(([aside, up], corner) => {
        if (corner) graphics.lineTo(middle + aside * size, y - up * size);
        else graphics.moveTo(middle + aside * size, y - up * size);
      });
      graphics.closePath().fillPath();
    }
  }
}
