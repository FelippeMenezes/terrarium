import type Phaser from 'phaser';
import type { Room } from '../../sim/aquarium/layout.ts';
import { DRAWER, FLAP, flapPoint, LID, lidPoint, STORAGE_COLORS, STORAGE_PRINTS, type StorageUnit } from '../mechanisms/storageDoors.ts';
import type { Project } from '../residents/ResidentMotion.ts';
import { FLOOR_HEIGHT } from '../scenery/rooms.ts';
import { addPhoto, canvasOf } from './photo.ts';

/** Atrás de todos os que trabalham no depósito: o que fica mais ao fundo está a 204 do vidro. */
const LAYER = 10 - 210 / 100;
/** O pedaço do módulo em que há algo que se mexe, com folga para a perspectiva. */
const AREA = { left: DRAWER.x - 30, right: FLAP.x + 26, top: 104 };
/** Faixas em pé da tampa da lata: cada uma tem a sua distância, e é isso que dá a perspectiva. */
const STRIPS = 20;

/** A imagem de um módulo, com o que foi pintado nela da última vez. */
interface Drawing {
  unit: StorageUnit;
  image: Phaser.GameObjects.Image;
  context: CanvasRenderingContext2D;
  drawnAt: string;
}

/**
 * O que os Reds abrem no depósito, no modo de imagens: pintado em perspectiva em uma imagem por módulo, e só quando algo se
 * mexe. A frente de cada peça usa a mesma pintura do 3D (storageDoors.ts).
 */
export class StorageDrawings {
  private readonly drawings: Drawing[];
  private readonly prints: HTMLCanvasElement;

  constructor(scene: Phaser.Scene, units: readonly StorageUnit[], private readonly project: Project, photoOf: (room: Room) => string) {
    this.prints = canvasOf(scene, STORAGE_PRINTS.name);
    this.drawings = units.map((unit) => {
      const { room, x, floor } = unit;
      const photo = canvasOf(scene, photoOf(room));
      const [wide, tall] = [photo.width / room.width, photo.height / FLOOR_HEIGHT];
      const [left, right] = [project(x + AREA.left, floor, 150, 0).x, project(x + AREA.right, floor, 200, 0).x];
      const [top, bottom] = [project(x, floor, 200, AREA.top).y, project(x, floor, 150, 0).y];
      const key = `storage-doors-${floor}-${Math.round(x)}`;
      const { canvas, context } = addPhoto(scene, key, Math.ceil((right - left) * wide), Math.ceil((bottom - top) * tall));
      context.setTransform(wide, 0, 0, tall, -left * wide, -top * tall);
      context.imageSmoothingQuality = 'high';
      const image = scene.add.image(left, top, key).setOrigin(0).setDepth(LAYER).setVisible(false)
        .setDisplaySize(canvas.width / wide, canvas.height / tall);
      return { unit, image, context, drawnAt: '' };
    });
  }

  /** Mostra os que estão na tela e refaz os que se mexeram. */
  draw(visible: Phaser.Geom.Rectangle): void {
    for (const drawing of this.drawings) {
      const { unit, image, context } = drawing;
      const shown = image.x < visible.right && image.x + image.displayWidth > visible.left
        && image.y < visible.bottom && image.y + image.displayHeight > visible.top;
      image.setVisible(shown);
      if (!shown) continue;
      const { drawer, tin, pills } = unit.open;
      const state = `${drawer},${tin},${pills}`;
      if (state === drawing.drawnAt) continue;
      drawing.drawnAt = state;
      context.clearRect(image.x - 1, image.y - 1, image.displayWidth + 2, image.displayHeight + 2);
      this.drawDrawer(unit, context);
      this.drawFlap(unit, context);
      this.drawLid(unit, context);
    }
  }

  /** Um ponto do módulo, na tela. */
  private at({ x: middle, floor }: StorageUnit, x: number, y: number, depth: number) {
    return this.project(middle + x, floor, depth, y);
  }

  private fill(context: CanvasRenderingContext2D, color: string, points: readonly { x: number; y: number }[]): void {
    context.fillStyle = color;
    context.beginPath();
    for (const { x, y } of points) context.lineTo(x, y);
    context.fill();
  }

  /** Copia um pedaço da pintura (`from`, de 0 a 1) para este retângulo da tela. */
  private paste(
    context: CanvasRenderingContext2D, [left, top, wide, tall]: readonly [number, number, number, number],
    from: { x: number; y: number }, to: { x: number; y: number },
  ): void {
    const { prints } = this;
    context.drawImage(prints, left * prints.width, top * prints.height, wide * prints.width, tall * prints.height,
      from.x, from.y, to.x - from.x, to.y - from.y);
  }

  /** O fundo e os lados da bandeja, depois a frente dela, que está sempre virada para o vidro. */
  private drawDrawer(unit: StorageUnit, context: CanvasRenderingContext2D): void {
    const { x, halfWidth: half, low, high, out, knob } = DRAWER;
    const depth = DRAWER.front - unit.open.drawer * out;
    if (unit.open.drawer > 0) {
      const back = DRAWER.front;
      const corner = (side: number, y: number, deep: number) => this.at(unit, x + side * half, y, deep);
      this.fill(context, STORAGE_COLORS.cardDark, [corner(-1, low, depth), corner(1, low, depth), corner(1, low, back), corner(-1, low, back)]);
      // De cima, vê-se a sombra dentro dela
      this.fill(context, '#75603f', [corner(-1, high, depth), corner(1, high, depth), corner(1, high, back), corner(-1, high, back)]);
      for (const side of [-1, 1]) {
        this.fill(context, '#a58c64', [corner(side, low, depth), corner(side, high, depth), corner(side, high, back), corner(side, low, back)]);
        const inner = (deep: number) => this.at(unit, x + side * (half - 1.4), high, deep);
        this.fill(context, STORAGE_COLORS.card, [corner(side, high, depth), inner(depth), inner(back), corner(side, high, back)]);
      }
    }
    this.paste(context, STORAGE_PRINTS.drawer, this.at(unit, x - half, high, depth), this.at(unit, x + half, low, depth));
    const { x: middle, y, scale } = this.at(unit, x, (low + high) / 2, depth - knob.long);
    for (const [color, size, shift] of [['#6b5426', 1.12, 0], [STORAGE_COLORS.knob, 0.95, 0], [STORAGE_COLORS.knobLight, 0.45, 0.3]] as const) {
      context.fillStyle = color;
      context.beginPath();
      context.arc(middle - shift * knob.radius, y - shift * knob.radius, knob.radius * size * scale, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** De frente, a tampinha que sobe parece só encurtar. */
  private drawFlap(unit: StorageUnit, context: CanvasRenderingContext2D): void {
    const { x, halfWidth: half, long, thick } = FLAP;
    const corner = (side: number, along: number, out: number) => {
      const { y, depth } = flapPoint(unit.open.pills, along, out);
      return this.at(unit, x + side * half, y, depth);
    };
    const [top, tip] = [corner(-1, 0, 0), corner(1, long, 0)];
    this.paste(context, STORAGE_PRINTS.pills, top, tip);
    // A ponta, que aparece quando ela se ergue
    if (unit.open.pills > 0.05) this.fill(context, '#e9853a', [corner(-1, long, 0), corner(1, long, 0), corner(1, long, -thick), corner(-1, long, -thick)]);
  }

  /** A tampa da lata, faixa por faixa, com as quinas redondas. */
  private drawLid(unit: StorageUnit, context: CanvasRenderingContext2D): void {
    const { width, height, thick, round } = LID;
    const point = (along: number, y: number, out: number) => {
      const { x, depth } = lidPoint(unit.open.tin, along, out);
      return this.at(unit, x, y, depth);
    };
    /** Quanto a quina redonda come da altura, neste ponto da largura. */
    const cut = (along: number) => {
      const near = Math.max(0, round - Math.min(along, width - along));
      return round - Math.sqrt(round * round - near * near);
    };
    const outline = (out: number) => {
      const along = Array.from({ length: STRIPS + 1 }, (_, i) => (i / STRIPS) * width);
      return [...along.map((a) => point(a, height - cut(a), out)), ...along.reverse().map((a) => point(a, cut(a), out))];
    };
    // A grossura: o contorno de trás aparece em volta do da frente
    if (unit.open.tin > 0) this.fill(context, STORAGE_COLORS.metal, outline(0));
    const face = outline(thick);
    // Aberta e à direita de quem olha, mostra o lado de dentro
    if (point(width, 0, thick).x >= point(0, 0, thick).x) {
      this.fill(context, STORAGE_COLORS.metalDark, face);
      return;
    }
    context.save();
    context.beginPath();
    for (const { x, y } of face) context.lineTo(x, y);
    context.clip();
    const [left, top, wide, tall] = STORAGE_PRINTS.tin;
    for (let i = 0; i < STRIPS; i++) {
      // A dobradiça fica no fim da pintura
      const [near, far] = [((i + 1) / STRIPS) * width, (i / STRIPS) * width];
      const [from, to] = [point(near, height, thick), point(far, 0, thick)];
      const part = [left + (1 - (i + 1) / STRIPS) * wide, top, wide / STRIPS, tall] as const;
      this.paste(context, part, from, { x: to.x + 0.35, y: (to.y + point(near, 0, thick).y) / 2 });
    }
    context.restore();
  }
}
