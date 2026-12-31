import type Phaser from 'phaser';
import type { Room } from '../../sim/aquarium/layout.ts';
import { CLOSET } from '../../sim/furniture/index.ts';
import type { Closet, ClosetDoors } from '../mechanisms/ClosetDoors.ts';
import { CARDBOARD, cardboardLight, CLOSET_FRONT, leafPoint } from '../mechanisms/closetVisit.ts';
import { CLOSET_BRANDS } from '../scenery/closetBrand.ts';
import { FLAT_EYE_Y, flatScale, floorY, ROOM_INNER } from '../scenery/rooms.ts';
import { addPhoto } from './photo.ts';

/** O pedaço da foto que muda com as portas, em volta do armário: do meio para cada lado, acima e abaixo do piso. */
const AREA = { half: 62, above: 150, below: 8 };
/** Na foto, o que está mais ao fundo fica mais perto do meio da sala. */
const FRONT_SCALE = flatScale(CLOSET_FRONT);
/** Por isso, longe do meio da sala, a folha aberta, que vem para a frente, também foge para o lado. */
const LEAF_DRIFT = flatScale(CLOSET_FRONT - CLOSET.halfWidth) - FRONT_SCALE;
/** Pixels por unidade. */
const SCALE = 1.5;

/** Meia porta de armário em movimento. */
interface Drawing {
  closet: Closet;
  half: number;
  image: Phaser.GameObjects.Image;
  context: CanvasRenderingContext2D;
  open: HTMLCanvasElement;
  drawnAt: number;
}

/**
 * Os armários no modo sem placa de vídeo. Fechadas, as portas já estão na foto da sala. Enquanto se mexem, um
 * pedaço dela é repintado: a foto de portas abertas e, por cima, as duas folhas em perspectiva.
 */
export class ClosetDrawings {
  private readonly drawings: Drawing[];
  /** As caixas, já no tamanho em que aparecem: copiar da folha original a cada quadro custaria caro. */
  private readonly boxes: HTMLCanvasElement;

  /** `photoOf`: a foto da sala com o armário aberto. */
  constructor(
    scene: Phaser.Scene, private readonly doors: ClosetDoors, sheet: HTMLCanvasElement,
    photoOf: (room: Room) => HTMLCanvasElement,
  ) {
    this.boxes = blankCanvas(Math.round(CLOSET.halfWidth * SCALE) * CLOSET_BRANDS.length, Math.round(CLOSET.height * SCALE));
    const context = this.boxes.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(sheet, 0, 0, this.boxes.width, this.boxes.height);
    this.drawings = doors.closets.map((closet, i) => {
      const { room, x } = closet;
      const photo = photoOf(room);
      const half = Math.ceil(AREA.half + Math.abs(x) * LEAF_DRIFT);
      const [width, height] = [half * 2, AREA.above + AREA.below];
      const open = blankCanvas(width, height);
      open
        .getContext('2d')!
        .drawImage(
          photo,
          photo.width / 2 + x * FRONT_SCALE - half,
          ROOM_INNER.height - AREA.above,
          width,
          height,
          0,
          0,
          width,
          height,
        );
      const { context, texture } = addPhoto(scene, `closet-${i}`, width * SCALE, height * SCALE);
      const image = scene.add.image(room.left + room.width / 2 + x * FRONT_SCALE, floorY(room.floor) + AREA.below, texture.key)
        .setOrigin(0.5, 1).setDisplaySize(width, height)
        // Mesma ordem dos Reds (ResidentSprite): atrás de quem está diante dele.
        .setDepth(10 - CLOSET_FRONT / 100).setVisible(false);
      return { closet, half, image, context, open, drawnAt: 0 };
    });
  }

  /** Desenha só as portas que estão se mexendo. As fechadas já estão na foto da sala. */
  draw(visible: Phaser.Geom.Rectangle): void {
    for (const drawing of this.drawings) {
      const { closet, half, image, context } = drawing;
      const angle = this.doors.angle(closet);
      const shown = angle !== 0 && image.x + half > visible.left && image.x - half < visible.right
        && image.y > visible.top && image.y - AREA.above < visible.bottom;
      image.setVisible(shown);
      if (!shown || drawing.drawnAt === angle) continue;
      context.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      context.drawImage(drawing.open, 0, 0);
      context.translate(half - closet.x * FRONT_SCALE, AREA.above);
      this.paintDoors(context, closet, angle);
      drawing.drawnAt = angle;
    }
  }

  /** Pinta as duas folhas. A origem do desenho é o meio da sala, na altura do piso. */
  paintDoors(context: CanvasRenderingContext2D, { x, brands }: Closet, angle: number): void {
    brands.forEach((brand, i) => this.paintLeaf(context, CLOSET_BRANDS.indexOf(brand), x, i ? 1 : -1, angle));
  }

  /** Em faixas em pé: cada uma tem a sua distância, e é isso que dá a perspectiva. */
  private paintLeaf(context: CanvasRenderingContext2D, brand: number, middle: number, side: -1 | 1, angle: number): void {
    const { boxes } = this;
    const column = boxes.width / CLOSET_BRANDS.length;
    /** Lugar na tela de um ponto da folha, visto da câmera das fotos. */
    const at = (along: number, up: number, out: number) => {
      const { x, depth } = leafPoint(angle, along, out);
      const scale = flatScale(depth);
      return { x: (middle + side * x) * scale, y: (FLAT_EYE_Y - up) * scale - FLAT_EYE_Y, scale };
    };
    const half = CLOSET.thick / 2;
    const [hinge, tip] = [at(0, 0, 0), at(CLOSET.halfWidth, 0, 0)];
    // Enquanto a ponta está mais para dentro do armário que a dobradiça, vê-se a frente; depois, o verso, de papelão
    const front = side * (hinge.x - tip.x) > 0;
    const face = front ? half : -half;
    const shade = 0.55 * (1 - Math.abs(Math.cos(angle)));
    const STRIPS = angle === 0 ? 1 : 16;
    for (let i = 0; i < STRIPS; i++) {
      const [from, to] = [at((i / STRIPS) * CLOSET.halfWidth, 1, face), at(((i + 1) / STRIPS) * CLOSET.halfWidth, 1, face)];
      const top = at(((i + 0.5) / STRIPS) * CLOSET.halfWidth, CLOSET.height - 0.5, face).y;
      const bottom = (from.y + to.y) / 2;
      // A folha da direita começa no fim da estampa
      const flipped = side > 0;
      const part = flipped ? STRIPS - 1 - i : i;
      const mirrored = (to.x > from.x) === flipped;
      const [left, width] = [Math.min(from.x, to.x), Math.abs(to.x - from.x) + (STRIPS > 1 ? 0.35 : 0)];
      context.save();
      if (front) {
        if (mirrored) { context.translate(left * 2 + width, 0); context.scale(-1, 1); }
        context.drawImage(
          boxes,
          (brand + part / STRIPS) * column,
          0,
          column / STRIPS,
          boxes.height,
          left,
          top,
          width,
          bottom - top,
        );
      } else {
        context.fillStyle = CARDBOARD.color;
        context.fillRect(left, top, width, bottom - top);
        context.fillStyle = `rgba(8, 9, 22, ${1 - cardboardLight(((i + 0.5) / STRIPS) * CLOSET.halfWidth)})`;
        context.fillRect(left, top, width, bottom - top);
      }
      context.fillStyle = `rgba(8, 9, 22, ${shade})`;
      context.fillRect(left, top, width, bottom - top);
      context.restore();
    }
    this.paintEdge(context, at, angle);
    if (!front) return;
    const { inset, height, radius, out } = CLOSET.knob;
    const knob = at(CLOSET.halfWidth - inset, height, half + out * 0.7);
    for (const [size, shift, color] of [[1.15, 0, '#5d5a68'], [1, 0, '#c9c4d4'], [0.5, 0.35, '#f7f3f8']] as const) {
      context.fillStyle = color;
      context.beginPath();
      context.arc(knob.x - shift * radius, knob.y - shift * radius, radius * size * knob.scale, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** A grossura da caixa, na ponta: de lado, é quase só ela que aparece. */
  private paintEdge(
    context: CanvasRenderingContext2D, at: (along: number, up: number, out: number) => { x: number; y: number }, angle: number,
  ): void {
    if (angle === 0) return;
    const half = CLOSET.thick / 2;
    context.fillStyle = '#7d7488';
    context.beginPath();
    for (const [up, out] of [[1, -half], [1, half], [CLOSET.height - 0.5, half], [CLOSET.height - 0.5, -half]] as const) {
      const { x, y } = at(CLOSET.halfWidth, up, out);
      context.lineTo(x, y);
    }
    context.fill();
  }
}

/** Um canvas em branco, deste tamanho. */
function blankCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  return canvas;
}
